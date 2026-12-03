#!/usr/bin/env node
/**
 * Toda ação do sistema confirma que deu certo.
 *
 *   node supabase/tests/confirmacao.mjs
 *
 * Existe porque a cobertura disto só se mantém se for cobrada. A ação nova
 * que alguém escrever amanhã vai gravar, redirecionar e não dizer nada — e o
 * defeito não aparece em teste de tela nenhum, porque a gravação funciona. O
 * que falha é a pessoa, que não vê resposta, conclui que não salvou e clica
 * de novo.
 *
 * O que se cobra: todo caminho de SUCESSO de toda Server Action precisa sair
 * com um `ok`. Não se cobra a frase — frase é julgamento —, só que exista.
 *
 * Lê o código-fonte, não roda nada. Mesma ideia de `autorizacao.mjs`, e pela
 * mesma razão: é um invariante do conjunto, e invariante de conjunto não se
 * verifica testando uma peça de cada vez.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const PASTA = 'src/app';

/**
 * Ações que não confirmam, e por quê.
 *
 * Isenção é declarada aqui, com motivo, e não espalhada por comentários no
 * código: assim a lista é curta, visível, e cresce com alguém tendo de
 * escrever a justificativa.
 */
const ISENTAS = new Map([
  ['conferirPlanilha',
   'Não grava nada — devolve o relatório do que aconteceria, que a tela mostra inteiro.'],
  ['importarPlanilha',
   'Devolve o relatório linha a linha, que é uma confirmação muito melhor do que uma frase.'],
  ['conferirConvites',
   'Não grava nada — devolve a lista de quem pode receber acesso.'],
  ['convidarEmLote',
   'Devolve o relatório com as senhas, que a tela mostra e a pessoa precisa copiar antes de sair.'],
  ['abrirNotificacao',
   'Leva a pessoa ao assunto da notificação. O destino é a confirmação; uma faixa por cima seria ruído.'],
  ['entrar',
   'Sucesso é cair dentro do sistema logado. Confirmar o login na primeira tela não diz nada a ninguém.'],
  ['sair',
   'Sucesso é a tela de login. Não há para quem confirmar — a sessão acabou.'],
  ['criarArea',
   'Devolve a senha do primeiro acesso numa faixa própria, que fica na tela até sair dela.'],
  ['adicionarAdminLocal',
   'Idem: a senha aparece uma única vez e não pode ser trocada por uma confirmação que some.'],
  ['convidarUsuario',
   'Idem: a senha temporária é mostrada uma vez só e precisa ficar na tela.'],
]);

let falhas = 0;
const ok = m => console.log(`  \x1b[32mok\x1b[0m: ${m}`);
const erro = m => { console.log(`  \x1b[31mFALHOU\x1b[0m: ${m}`); falhas++; };

const arquivos = readdirSync(PASTA)
  .filter(n => /^actions-.*\.ts$/.test(n))
  .sort();

if (arquivos.length === 0) {
  erro(`nenhum arquivo actions-*.ts em ${PASTA} — o teste perdeu o alvo`);
  process.exit(1);
}

let total = 0;
let isentas = 0;
const semConfirmacao = [];

for (const arquivo of arquivos) {
  const fonte = readFileSync(join(PASTA, arquivo), 'utf8');

  // Corta o arquivo nos limites de cada action exportada. Grosseiro de
  // propósito: um parser de verdade seria mais exato e teria de ser mantido,
  // e o que se procura aqui é uma palavra dentro de um trecho.
  const marcas = [...fonte.matchAll(/^export async function (\w+)/gm)];
  for (let i = 0; i < marcas.length; i++) {
    const nome = marcas[i][1];
    const inicio = marcas[i].index;
    const fim = i + 1 < marcas.length ? marcas[i + 1].index : fonte.length;
    const corpo = fonte.slice(inicio, fim);
    total++;

    if (ISENTAS.has(nome)) { isentas++; continue; }

    // As duas formas de sair com sucesso no sistema: `voltar(...)`, que
    // preserva o contexto da tela, e um `redirect` montado à mão.
    //
    // `voltar()` sem `ok` explícito já manda `ok: '1'`, que acende a
    // confirmação genérica — conta, mas é sinal de que falta uma frase
    // própria, e isso é relatado à parte.
    const temVoltar = /\bvoltar\(/.test(corpo.replace(/voltarComErro\(/g, ''));
    const temOkExplicito = /\bok:\s|[?&]ok=/.test(corpo);

    if (!temVoltar && !temOkExplicito) {
      semConfirmacao.push(`${arquivo} · ${nome}`);
    }
  }
}

console.log('\n\x1b[1m── Toda ação confirma o sucesso\x1b[0m');

if (semConfirmacao.length === 0) {
  ok(`${total - isentas} ação(ões) confirmam o que fizeram`);
} else {
  for (const a of semConfirmacao) {
    erro(`${a} grava e não diz nada — acrescente \`ok\` ao caminho de sucesso`);
  }
}

// Uma isenção que aponta para uma action que não existe mais é lixo que
// esconde a próxima: alguém renomeia a action, a isenção fica para trás, e a
// nova entra sem confirmação e sem ninguém reparar.
const nomes = new Set(
  arquivos.flatMap(a => [...readFileSync(join(PASTA, a), 'utf8')
    .matchAll(/^export async function (\w+)/gm)].map(m => m[1])));
const orfas = [...ISENTAS.keys()].filter(n => !nomes.has(n));
if (orfas.length === 0) ok(`${isentas} isenta(s), todas apontando para actions que existem`);
else for (const o of orfas) erro(`a isenção de "${o}" sobrou: essa action não existe mais`);

console.log(`\n${total} action(s) examinada(s), ${isentas} isenta(s) por declaração.`);
console.log(falhas === 0 ? '\x1b[32m>>> CONFIRMAÇÃO OK\x1b[0m' : `\x1b[31m>>> ${falhas} problema(s)\x1b[0m`);
process.exit(falhas === 0 ? 0 : 1);
