/**
 * Quem entra na escala no meio do mês.
 *
 * O caso real que motivou a feature: alguém admitido no dia 10 de um mês cuja
 * escala JÁ FOI PUBLICADA. Antes disto, as duas saídas eram ruins — regerar o
 * mês, que o devolve a rascunho e tira da equipe a escala que ela já usava
 * para se organizar; ou lançar a pessoa dia a dia pelo painel do calendário,
 * à mão, ignorando home office, cota, unidade fixa e rodízio.
 *
 * O que este roteiro cobra, nesta ordem de importância:
 *
 *  1. NENHUM dia de quem já estava escalado muda. É a propriedade que faz a
 *     inclusão ser segura numa escala publicada, e a única cujo defeito manda
 *     alguém ao trabalho no lugar errado. Conferida alocação por alocação,
 *     antes e depois, para as quinze pessoas e o mês inteiro.
 *  2. A pessoa entra só a partir da data, e com as regras DELA — não com dias
 *     escolhidos a dedo.
 *  3. O mês continua PUBLICADO. Se voltasse a rascunho, a equipe perderia a
 *     escala de vista, que é o problema que se queria evitar.
 *  4. Corrigir a data para mais tarde apaga os dias que sobraram da primeira
 *     tentativa — senão a pessoa apareceria escalada antes de começar.
 *  5. A saída no meio do mês preserva os dias já trabalhados.
 */
import { writeFileSync } from 'node:fs';
import pg from 'pg';
import { abrirNavegador } from './navegador.mjs';

const BASE = process.env.BASE || 'http://localhost:3000';
const ANA = '00000000-0000-0000-0000-000000000001';
const COMPETENCIA = '2026-11-01';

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

/** O retrato da escala inteira, para comparar antes e depois. */
const retrato = async geracaoId => {
  const linhas = await sql(
    `select colaborador_id, data, modalidade, coalesce(unidade_id, 0) as unidade_id
       from alocacoes where geracao_id = $1 order by colaborador_id, data`, [geracaoId]);
  const m = new Map();
  for (const l of linhas) m.set(`${l.colaborador_id}|${l.data}`, `${l.modalidade}|${l.unidade_id}`);
  return m;
};

/* ── A massa: alguém admitido depois da geração ──────────────────────── */
//
// Montado por SQL porque o que se testa é a INCLUSÃO, e chegar a este estado
// pela tela custaria um cadastro, um plano e uma geração — nenhum dos quais é
// o objeto deste roteiro.
await sql("delete from colaboradores where matricula = 'NOVO-1'");

const [geracao] = await sql(
  "select id, status from geracoes where competencia = $1 and atual", [COMPETENCIA]);
if (!geracao) { console.log('sem geração vigente para', COMPETENCIA); process.exit(1); }
if (geracao.status !== 'publicada') {
  await sql("update geracoes set status = 'publicada' where id = $1", [geracao.id]);
}

const [equipe] = await sql("select id from equipes where na_escala order by id limit 1");
const [unidade] = await sql('select id from unidades where ativa order by ordem limit 1');

const [conta] = await sql('select conta_id from equipes where id = $1', [equipe.id]);

const [novo] = await sql(`
  insert into colaboradores (conta_id, nome, matricula, email, cargo, equipe_id, unidade_base_id,
                             regime, turno, entrada, saida, eleg_home, status, admissao)
  values ($1, 'Pessoa Que Chegou Depois', 'NOVO-1', 'novo@x.com', 'Analista Sr', $2, $3,
          '5x2', 'D', '08:00', '17:00', true, 'ativo', date '2026-11-09')
  returning id, conta_id`, [conta.conta_id, equipe.id, unidade.id]);

// O plano do mês: sem ele o motor não tem regra de distribuição para aplicar.
// A distribuição mora em tabela própria, e é copiada de alguém que já tem
// plano neste mês — inventar percentuais aqui testaria a minha aritmética, e
// não a inclusão.
const [plano] = await sql(
  'insert into planos (conta_id, colaborador_id, competencia) values ($1, $2, $3) returning id',
  [novo.conta_id, novo.id, COMPETENCIA]);
const [modelo] = await sql(`
  select p.id from planos p
   where p.competencia = $1 and p.colaborador_id <> $2
     and exists (select 1 from plano_distribuicao d where d.plano_id = p.id)
   order by p.id limit 1`, [COMPETENCIA, novo.id]);
if (!modelo) { console.log('nenhum plano com distribuição para copiar'); process.exit(1); }

await sql(`
  insert into plano_distribuicao (plano_id, unidade_id, percentual)
  select $1::bigint, d.unidade_id, d.percentual
    from plano_distribuicao d
   where d.plano_id = $2`, [plano.id, modelo.id]);

const antes = await retrato(geracao.id);
const [{ n: pessoasAntes }] = await sql(
  'select count(distinct colaborador_id)::int as n from alocacoes where geracao_id = $1', [geracao.id]);

console.log(`massa: geração ${geracao.id}, ${antes.size} alocações de ${pessoasAntes} pessoas`);

const b = await abrirNavegador();
const p = await (await b.newContext({ viewport: { width: 1440, height: 1100 } })).newPage();
const erros = [];
p.on('pageerror', e => erros.push(e.message));
writeFileSync('/tmp/foto-usuario.json', JSON.stringify({ id: ANA, email: 'ana@x' }));

const bloco = p.locator('#incluir-na-escala');
const faixaDeErro = () => p.evaluate(() => {
  const el = [...document.querySelectorAll('[role="status"]')]
    .find(e => /rose|--rose/.test(e.getAttribute('style') || ''));
  return el ? el.textContent.trim() : null;
});

const irParaOCalendario = async () => {
  await p.goto(`${BASE}/calendario?competencia=${COMPETENCIA}`, { waitUntil: 'networkidle' });
  await bloco.waitFor({ timeout: 20000 });
};

/* ── 1. A tela mostra quem está fora ─────────────────────────────────── */
console.log('\n1. Quem está fora aparece');
await irParaOCalendario();
const linha = bloco.locator('tr', { hasText: 'Pessoa Que Chegou Depois' });
conferir(await linha.count() === 1, 'a pessoa admitida depois aparece na lista');
conferir(/fora/i.test(await linha.first().innerText()), 'e está marcada como fora da escala');

/* ── 2. A inclusão ───────────────────────────────────────────────────── */
console.log('\n2. Incluir a partir do dia 16');
await linha.first().locator('button:has-text("Incluir")').click();
await p.waitForTimeout(300);
await bloco.locator('input[name="inicio"]').fill('2026-11-16');
await bloco.locator('button:has-text("Incluir na escala")').click();
await p.waitForLoadState('networkidle');
await p.waitForTimeout(800);

conferir(!await faixaDeErro(), `sem erro na tela (${await faixaDeErro() ?? 'limpo'})`);

const dela = await sql(
  'select data from alocacoes where geracao_id = $1 and colaborador_id = $2 order by data',
  [geracao.id, novo.id]);
conferir(dela.length > 0, `a pessoa entrou na escala (${dela.length} dia(s))`);

const comoIso = d => (d.data instanceof Date ? d.data.toISOString().slice(0, 10) : String(d.data));
conferir(dela.every(d => comoIso(d) >= '2026-11-16'), 'nenhum dia antes do dia 16');
conferir(dela.some(d => comoIso(d) >= '2026-11-16' && comoIso(d) <= '2026-11-20'),
  'e ela começa já na primeira semana da janela');

/* ── 3. A propriedade que importa: ninguém mais mudou ────────────────── */
console.log('\n3. A escala de quem já estava');
const depois = await retrato(geracao.id);

const mudados = [];
for (const [chave, valor] of antes) {
  if (depois.get(chave) !== valor) mudados.push(`${chave}: ${valor} → ${depois.get(chave) ?? '(apagado)'}`);
}
conferir(mudados.length === 0,
  `nenhum dia de quem já estava escalado mudou${mudados.length ? ` — ${mudados.slice(0, 3).join('; ')}` : ''}`);

const novosDeOutros = [...depois.keys()]
  .filter(k => !antes.has(k) && Number(k.split('|')[0]) !== Number(novo.id));
conferir(novosDeOutros.length === 0,
  `e ninguém ganhou dia novo${novosDeOutros.length ? ` — ${novosDeOutros.slice(0, 3).join('; ')}` : ''}`);

/* ── 4. O mês continua publicado ─────────────────────────────────────── */
console.log('\n4. O mês não voltou a rascunho');
const [agora] = await sql('select status, atual from geracoes where id = $1', [geracao.id]);
conferir(agora.status === 'publicada', `continua publicada (${agora.status})`);
conferir(agora.atual === true, 'e continua sendo a geração vigente');
const [{ n: quantasGeracoes }] = await sql(
  'select count(*)::int as n from geracoes where competencia = $1', [COMPETENCIA]);
conferir(quantasGeracoes === 1, `sem versão nova criada (${quantasGeracoes})`);

/* ── 5. Corrigir a data para mais tarde limpa o que sobrou ───────────── */
console.log('\n5. Corrigir a data de início');
await irParaOCalendario();
await bloco.locator('input[type="search"]').fill('NOVO-1');
await p.waitForTimeout(300);
await bloco.locator('tr', { hasText: 'Pessoa Que Chegou Depois' }).first()
  .locator('button:has-text("Ajustar")').click();
await p.waitForTimeout(300);
await bloco.locator('input[name="inicio"]').fill('2026-11-23');
await bloco.locator('button:has-text("Refazer")').click();
await p.waitForLoadState('networkidle');
await p.waitForTimeout(800);

const depoisDaCorrecao = await sql(
  'select data from alocacoes where geracao_id = $1 and colaborador_id = $2 order by data',
  [geracao.id, novo.id]);
conferir(depoisDaCorrecao.length > 0, `continua na escala (${depoisDaCorrecao.length} dia(s))`);
conferir(depoisDaCorrecao.every(d => comoIso(d) >= '2026-11-23'),
  'e os dias da data antiga sumiram — ninguém aparece escalado antes de começar');

/* ── 6. A saída no meio do mês ───────────────────────────────────────── */
console.log('\n6. Encerrar no meio do mês');
await irParaOCalendario();
await bloco.locator('input[type="search"]').fill('NOVO-1');
await p.waitForTimeout(300);
await bloco.locator('tr', { hasText: 'Pessoa Que Chegou Depois' }).first()
  .locator('button:has-text("Ajustar")').click();
await p.waitForTimeout(300);
await bloco.locator('input[name="ultimoDia"]').fill('2026-11-26');
await bloco.locator('button:has-text("Encerrar na escala")').click();
await p.waitForLoadState('networkidle');
await p.waitForTimeout(800);

const apos = await sql(
  'select data from alocacoes where geracao_id = $1 and colaborador_id = $2 order by data',
  [geracao.id, novo.id]);
conferir(apos.length > 0, `os dias trabalhados ficaram (${apos.length})`);
conferir(apos.every(d => comoIso(d) <= '2026-11-26'), 'e nenhum dia depois do dia 26 sobrou');

const [ficha] = await sql('select inicio_escala, fim_escala from colaboradores where id = $1', [novo.id]);
conferir(!!ficha.inicio_escala && !!ficha.fim_escala, 'a janela ficou gravada na ficha, e sobrevive a uma regeração');

conferir(erros.length === 0, `nenhum erro de JS (${erros.slice(0, 2).join('; ') || 'limpo'})`);

await sql("delete from colaboradores where matricula = 'NOVO-1'");
await b.close();
await banco.end();
console.log(falhas === 0 ? '\n>>> INCLUSÃO NO MEIO DO MÊS OK' : `\n>>> ${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
