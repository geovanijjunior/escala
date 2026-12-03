/**
 * A lista de gestor oferece só gestores.
 *
 * O defeito: os dois seletores de gestor — o da equipe, em Parâmetros, e o da
 * ficha do colaborador — listavam TODO MUNDO da área. Escolher ali um
 * colaborador não dava erro nenhum: a equipe ficava com um "gestor" que não
 * enxerga a tela de aprovação, e as solicitações dela passavam a cair numa
 * fila que ninguém vê. O erro só aparece semanas depois, quando alguém
 * pergunta por que o pedido não andou.
 *
 * Três coisas, e a terceira é a que costuma ser esquecida:
 *
 *  1. a lista mostra gestores, e só;
 *  2. o servidor recusa um id de não-gestor mandado por fora da tela — lista
 *     filtrada é conveniência, não tranca;
 *  3. quem JÁ ESTÁ atribuído e perdeu o papel continua na lista. Sem isso,
 *     abrir a equipe para mudar o turno faria o `<select>` cair na primeira
 *     opção, e salvar trocaria o gestor sem ninguém pedir.
 */
import { writeFileSync } from 'node:fs';
import pg from 'pg';
import { abrirNavegador } from './navegador.mjs';

const BASE = process.env.BASE || 'http://localhost:3000';
const ANA = '00000000-0000-0000-0000-000000000001';

const banco = new pg.Pool({
  host: process.env.PGHOST || '/tmp',
  port: Number(process.env.PGPORT || 5433),
  user: process.env.PGUSER || 'postgres',
  database: process.env.PGDATABASE || 'manual',
});
const sql = async (t, a = []) => (await banco.query(t, a)).rows;

let falhas = 0;
const conferir = (ok, rotulo) => {
  console.log(`  ${ok ? 'ok' : 'FALHOU'}: ${rotulo}`);
  if (!ok) falhas++;
};

const papeis = await sql('select id, nome, papel from perfis where conta_id is not null order by papel, nome');
const gestores = papeis.filter(p => p.papel === 'gestor');
const naoGestores = papeis.filter(p => p.papel !== 'gestor');
console.log(`massa: ${gestores.length} gestor(es), ${naoGestores.length} não-gestor(es)`);
if (gestores.length === 0 || naoGestores.length === 0) {
  console.log('massa insuficiente: é preciso ao menos um de cada');
  process.exit(1);
}

const b = await abrirNavegador();
const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
const erros = [];
p.on('pageerror', e => erros.push(e.message));
writeFileSync('/tmp/foto-usuario.json', JSON.stringify({ id: ANA, email: 'ana@x' }));

const opcoesDe = async seletor => seletor.locator('option').evaluateAll(
  os => os.map(o => ({ valor: o.value, texto: o.textContent.trim() })));

/* ── 1. A lista da equipe ────────────────────────────────────────────── */
console.log('\n1. Seletor de gestor da equipe');
await p.goto(`${BASE}/parametros?aba=equipes&equipe=novo`, { waitUntil: 'networkidle' });
const formEquipe = p.locator('form:has(button:text-is("Adicionar equipe"))');
await formEquipe.waitFor({ timeout: 20000 });

const daEquipe = await opcoesDe(formEquipe.locator('select[name="gestorId"]'));
const idsOferecidos = daEquipe.map(o => o.valor).filter(Boolean);
conferir(
  idsOferecidos.every(id => gestores.some(g => g.id === id)),
  `só gestores na lista (${idsOferecidos.length} opção(ões))`,
);
conferir(
  !idsOferecidos.some(id => naoGestores.some(n => n.id === id)),
  'nenhum colaborador ou planejamento aparece como gestor possível',
);
conferir(daEquipe.some(o => o.valor === ''), 'a opção "sem gestor" continua existindo');

/* ── 2. A lista da ficha do colaborador ──────────────────────────────── */
console.log('\n2. Seletor de gestor da ficha');
await p.goto(`${BASE}/colaboradores?novo=1`, { waitUntil: 'networkidle' });
const formColab = p.locator('form:has(select[name="gestorId"])').first();
await formColab.waitFor({ timeout: 20000 });

const daFicha = await opcoesDe(formColab.locator('select[name="gestorId"]'));
const idsFicha = daFicha.map(o => o.valor).filter(Boolean);
conferir(
  idsFicha.length > 0 && idsFicha.every(id => gestores.some(g => g.id === id)),
  `só gestores também aqui (${idsFicha.length} opção(ões))`,
);
conferir(daFicha.some(o => /herdar da equipe/i.test(o.texto)), 'a opção de herdar da equipe continua');

// A lista de "Usuário do sistema" NÃO pode ter sido filtrada junto: qualquer
// pessoa pode ser ligada a uma ficha, gestor ou não.
const doVinculo = await opcoesDe(formColab.locator('select[name="perfilId"]'));
conferir(
  doVinculo.map(o => o.valor).filter(Boolean).length > idsFicha.length,
  `o seletor de usuário do sistema segue com todo mundo (${doVinculo.length - 1})`,
);

/* ── 3. Quem perdeu o papel, mas já está atribuído, continua na lista ── */
console.log('\n3. Gestor rebaixado que já está atribuído');
const [equipeComGestor] = await sql(
  'select id, nome, gestor_id from equipes where gestor_id is not null limit 1');
if (!equipeComGestor) {
  console.log('  (pulado: nenhuma equipe com gestor na massa)');
} else {
  const papelOriginal = papeis.find(x => x.id === equipeComGestor.gestor_id)?.papel;
  await sql("update perfis set papel = 'colaborador' where id = $1", [equipeComGestor.gestor_id]);

  await p.goto(`${BASE}/parametros?aba=equipes&equipe=${equipeComGestor.id}`, { waitUntil: 'networkidle' });
  const f = p.locator('form:has(select[name="gestorId"])').first();
  await f.waitFor({ timeout: 20000 });
  const opcoes = await opcoesDe(f.locator('select[name="gestorId"]'));

  const aindaEsta = opcoes.find(o => o.valor === equipeComGestor.gestor_id);
  conferir(!!aindaEsta, 'o gestor rebaixado continua na lista da equipe dele');
  conferir(/já não é gestor/i.test(aindaEsta?.texto ?? ''),
    `e vem marcado ("${aindaEsta?.texto ?? '—'}")`);
  conferir(
    await f.locator('select[name="gestorId"]').inputValue() === String(equipeComGestor.gestor_id),
    'e segue selecionado — abrir a tela não troca o gestor sozinho',
  );

  await sql('update perfis set papel = $1 where id = $2', [papelOriginal, equipeComGestor.gestor_id]);
}

/* ── 4. O servidor recusa o que a tela não oferece ───────────────────── */
//
// Lista filtrada é conveniência. A tranca é esta: um formulário montado por
// fora, com o id de um colaborador no lugar do gestor.
console.log('\n4. Formulário forjado');
{
  const intruso = naoGestores.find(n => n.papel === 'colaborador') ?? naoGestores[0];
  await sql("delete from equipes where nome = 'Equipe Do Forjado'");

  // Server Action não é alcançável por POST cru, então o caminho realista de
  // adulteração é a própria tela: acrescentar a opção proibida ao <select> e
  // selecioná-la, que é o que qualquer pessoa faz com o inspetor aberto.
  await p.goto(`${BASE}/parametros?aba=equipes&equipe=novo`, { waitUntil: 'networkidle' });
  const f = p.locator('form:has(button:text-is("Adicionar equipe"))');
  await f.waitFor({ timeout: 20000 });
  await f.locator('input[name="nome"]').fill('Equipe Do Forjado');

  // Acrescenta a opção proibida ao <select> e a seleciona — exatamente o que
  // o inspetor do navegador permite.
  await f.locator('select[name="gestorId"]').evaluate((sel, id) => {
    const o = document.createElement('option');
    o.value = id;
    o.textContent = 'intruso';
    sel.appendChild(o);
    sel.value = id;
  }, intruso.id);

  await f.locator('button:text-is("Adicionar equipe")').click();
  await p.waitForLoadState('networkidle');
  await p.waitForTimeout(500);

  const faixa = await p.evaluate(() => {
    const el = [...document.querySelectorAll('[role="alert"]')]
      .find(e => /rose|--rose/.test(e.getAttribute('style') || ''));
    return el ? el.textContent.trim() : null;
  });
  conferir(!!faixa && /não tem o papel de gestor/i.test(faixa),
    `o servidor recusa e explica ("${faixa ?? 'nenhum erro'}")`);

  const [criada] = await sql("select gestor_id from equipes where nome = 'Equipe Do Forjado'");
  conferir(!criada, 'e a equipe não foi criada');
  await sql("delete from equipes where nome = 'Equipe Do Forjado'");
}

conferir(erros.length === 0, `nenhum erro de JS (${erros.slice(0, 2).join('; ') || 'limpo'})`);

await b.close();
await banco.end();
console.log(falhas === 0 ? '\n>>> LISTA DE GESTOR OK' : `\n>>> ${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
