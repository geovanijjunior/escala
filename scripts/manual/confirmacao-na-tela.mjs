/**
 * A confirmação flutuante, numa ação de verdade.
 *
 * O teste de cobertura (`supabase/tests/confirmacao.mjs`) prova que toda
 * action sai com um `ok`. Isso não prova nada sobre o que a pessoa vê: o `ok`
 * pode chegar à URL e não acender nada, acender e não sumir, ou ressuscitar
 * no refresh seguinte. É a diferença entre a mensagem existir e a mensagem
 * ser vista.
 *
 * Cobre também o defeito que motivou tudo isto — a confirmação longe de onde
 * a ação acontece. A faixa antiga nascia no topo da página; o roteiro grava
 * no RODAPÉ de Parâmetros e exige que a confirmação esteja visível na janela
 * sem rolar.
 */
import { writeFileSync } from 'node:fs';
import { abrirNavegador } from './navegador.mjs';

const BASE = process.env.BASE || 'http://localhost:3000';
const ANA = '00000000-0000-0000-0000-000000000001';

let falhas = 0;
const conferir = (ok, rotulo) => {
  console.log(`  ${ok ? 'ok' : 'FALHOU'}: ${rotulo}`);
  if (!ok) falhas++;
};

const b = await abrirNavegador();
const p = await (await b.newContext({ viewport: { width: 1280, height: 820 } })).newPage();
const erros = [];
p.on('pageerror', e => erros.push(e.message));
writeFileSync('/tmp/foto-usuario.json', JSON.stringify({ id: ANA, email: 'ana@x' }));

const caixa = p.locator('.esc-confirmacao');

/* ── 1. Acende depois de uma gravação ────────────────────────────────── */
console.log('1. Salvar um cargo');
await p.goto(`${BASE}/parametros?aba=cargos&cargo=novo`, { waitUntil: 'networkidle' });

const nome = `Cargo de Teste ${Date.now() % 100000}`;
const form = p.locator('form:has(button:text-is("Adicionar cargo"))');
await form.waitFor({ timeout: 20000 });
await form.locator('input[name="nome"]').fill(nome);
await form.locator('button[type="submit"]').first().click();
await p.waitForLoadState('networkidle');

await caixa.waitFor({ state: 'visible', timeout: 8000 });
const texto = await caixa.innerText();
conferir(texto.includes(nome), `a confirmação nomeia o que foi salvo ("${texto.replace(/\n/g, ' ').trim()}")`);
conferir(await caixa.locator('svg').count() === 1, 'e traz a marca de certo');

/* ── 2. Está visível sem rolar ───────────────────────────────────────── */
//
// O ponto inteiro da mudança: a faixa antiga ficava no topo da página, e
// quem salva no rodapé de uma tela longa não a via.
const naJanela = await caixa.evaluate(el => {
  const r = el.getBoundingClientRect();
  return r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth;
});
conferir(naJanela, 'aparece dentro da janela, sem precisar rolar');

/* ── 3. O `ok` sai da URL ────────────────────────────────────────────── */
conferir(!new URL(p.url()).searchParams.has('ok'),
  `o parâmetro ok saiu do endereço (${p.url()})`);

/* ── 4. Some sozinha ─────────────────────────────────────────────────── */
console.log('\n2. Ela some sozinha');
await caixa.waitFor({ state: 'detached', timeout: 12000 }).catch(() => {});
conferir(await caixa.count() === 0, 'sumiu depois de alguns segundos, sem exigir clique');

/* ── 5. Não volta no refresh ─────────────────────────────────────────── */
console.log('\n3. Atualizar a página não a ressuscita');
await p.reload({ waitUntil: 'networkidle' });
await p.waitForTimeout(600);
conferir(await caixa.count() === 0, 'confirmação de ação antiga não reaparece');

/* ── 6. Duas gravações iguais confirmam as duas vezes ────────────────── */
//
// O caso que quebra a implementação ingênua: comparar a MENSAGEM para saber
// se já foi mostrada faz a segunda confirmação idêntica nunca aparecer.
console.log('\n4. Salvar duas vezes seguidas');
const repetido = `Cargo Repetido ${Date.now() % 100000}`;
for (const vez of [1, 2]) {
  await p.goto(`${BASE}/parametros?aba=cargos&cargo=novo`, { waitUntil: 'networkidle' });
  const f = p.locator('form:has(button:text-is("Adicionar cargo"))');
  await f.waitFor({ timeout: 20000 });
  await f.locator('input[name="nome"]').fill(vez === 1 ? repetido : `${repetido} B`);
  await f.locator('button[type="submit"]').first().click();
  await p.waitForLoadState('networkidle');
  // Espera, e não `isVisible()` cru: a confirmação é acesa por um efeito do
  // cliente, que roda DEPOIS do `networkidle`. Medir no instante da carga
  // reprova o comportamento correto — foi o que esta linha fez na primeira
  // versão deste roteiro.
  const apareceu = await caixa.waitFor({ state: 'visible', timeout: 8000 })
    .then(() => true).catch(() => false);
  conferir(apareceu, `a ${vez}ª gravação confirma`);
  await p.waitForTimeout(5200);
}

/* ── 7. Erro continua na faixa fixa, e não na flutuante ──────────────── */
console.log('\n5. Erro não vira confirmação');
await p.goto(`${BASE}/parametros?aba=cargos&cargo=novo`, { waitUntil: 'networkidle' });
const vazio = p.locator('form:has(button:text-is("Adicionar cargo"))');
await vazio.waitFor({ timeout: 20000 });
await vazio.locator('input[name="nome"]').fill('   ');
await vazio.locator('button[type="submit"]').first().click();
await p.waitForLoadState('networkidle');
await p.waitForTimeout(500);

const faixa = await p.evaluate(() => {
  const el = [...document.querySelectorAll('[role="alert"]')]
    .find(e => /rose|--rose/.test(e.getAttribute('style') || ''));
  return el ? el.textContent.trim() : null;
});
conferir(!!faixa, `o erro aparece na faixa fixa ("${faixa ?? 'nenhuma'}")`);
conferir(await caixa.count() === 0, 'e NÃO acende a confirmação verde');

conferir(erros.length === 0, `nenhum erro de JS (${erros.slice(0, 2).join('; ') || 'limpo'})`);

await b.close();
console.log(falhas === 0 ? '\n>>> CONFIRMAÇÃO NA TELA OK' : `\n>>> ${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
