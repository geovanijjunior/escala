'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getSessao, exigirPlanejamento, exigirEditorDeEscala } from '@/lib/sessao';
import { registrarLog } from '@/lib/log';
import { rotaComErro, rotaInterna } from '@/lib/volta';
import { carregarContextoMes, getGeracaoAtual, simular } from '@/lib/data/escalas';
import { formatarCompetencia, formatarData, partesIso, diasNoMes, iso } from '@/lib/domain/escalas/datas';
import { mensagemErroBanco } from '@/lib/erros-banco';
import type { Modalidade } from '@/lib/domain/escalas/tipos';

/**
 * Entrada de um colaborador numa escala JÁ PUBLICADA.
 *
 * O problema que isto resolve: alguém admitido no dia 10 não tinha como entrar
 * no mês corrente. A escala estava publicada, e as únicas saídas eram ruins —
 * regerar o mês, que o devolve a rascunho e tira da equipe a escala que ela já
 * usava para se organizar; ou lançar a pessoa dia a dia pelo painel do
 * calendário, à mão, ignorando home office, cota, unidade fixa e rodízio.
 *
 * O que se faz aqui é o contrário das duas: o motor roda com as regras dela,
 * e não com o dedo de quem cadastra; e o mês continua publicado, porque nada
 * do que a equipe já viu muda.
 *
 * ── Como a escala de todo mundo fica intacta ──────────────────────────
 *
 * Toda alocação que já existe na geração vigente — de todas as pessoas — vira
 * trava antes de o motor rodar. O motor recebe o mês inteiro já decidido e só
 * tem liberdade nos dias de quem está entrando. Não é uma promessa: é o mesmo
 * mecanismo da geração parcial, e o resultado é conferido linha a linha antes
 * de gravar (ver `divergencias` abaixo). Se alguma alocação alheia tiver
 * mudado, nada é gravado.
 *
 * As capacidades das unidades e as cotas de equipe continuam valendo: a pessoa
 * entra no espaço que sobrou. Se não sobrou, o motor devolve conflito, e o
 * conflito aparece — em vez de estourar a lotação em silêncio.
 */

const VOLTA = '/gerar';

function erro(volta: string, msg: string): never {
  redirect(rotaComErro(volta, msg));
}

export async function incluirNaEscala(formData: FormData) {
  const sessao = await getSessao();
  exigirPlanejamento(sessao.papel, VOLTA);

  const volta = rotaInterna(formData.get('volta'), VOLTA);
  const competencia = String(formData.get('competencia') ?? '');
  const colaboradorId = Number(formData.get('colaboradorId'));
  const inicio = String(formData.get('inicio') ?? '').trim();

  if (!/^\d{4}-\d{2}-01$/.test(competencia)) erro(volta, 'Competência inválida.');
  if (!colaboradorId) erro(volta, 'Selecione quem entra na escala.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio)) erro(volta, 'Informe a data de início na escala.');

  // A data precisa cair DENTRO do mês que está sendo alterado. Fora dele, a
  // inclusão não teria efeito nenhum e a tela diria que deu certo.
  const [ano, mes] = partesIso(competencia);
  const primeiro = iso(ano, mes, 1);
  const ultimo = iso(ano, mes, diasNoMes(ano, mes));
  if (inicio < primeiro || inicio > ultimo) {
    erro(volta, `A data de início precisa estar dentro de ${formatarCompetencia(competencia)}.`);
  }

  const supabase = await createClient();

  const geracao = await getGeracaoAtual(competencia);
  if (!geracao) erro(volta, 'Não há escala gerada para esse mês. Gere a escala antes de incluir alguém.');
  // Mês encerrado recusa, e o gestor não inclui ninguém — incluir é decidir
  // cobertura, que é trabalho do Planejamento. `exigirPlanejamento` acima já
  // barrou o gestor; isto barra o mês fechado, com a mensagem certa.
  exigirEditorDeEscala(sessao.papel, geracao.status, volta);

  // ── 1. A janela entra na ficha ANTES de simular ──────────────────────
  //
  // O motor lê a janela de `colaboradores`, não de um parâmetro: é o que faz a
  // data sobreviver a uma regeração futura do mês. Gravar depois de simular
  // produziria uma escala que a próxima geração desfaz.
  const { error: erroJanela } = await supabase
    .from('colaboradores')
    .update({ inicio_escala: inicio })
    .eq('id', colaboradorId);
  if (erroJanela) erro(volta, `Não foi possível definir a data de início: ${mensagemErroBanco(erroJanela)}`);

  const ctx = await carregarContextoMes(competencia, sessao.conta.id);
  const pessoa = ctx.colaboradores.find(c => c.id === colaboradorId);
  if (!pessoa) erro(volta, 'Colaborador não encontrado nesta área.');
  if (pessoa.status !== 'ativo') erro(volta, `${pessoa.nome} não está ativo e não entra em escala.`);

  const equipe = ctx.equipes.find(e => e.id === pessoa.equipeId);
  if (equipe && !equipe.naEscala) {
    erro(volta, `A equipe ${equipe.nome} está fora da escala. ${pessoa.nome} não seria alocado.`);
  }

  // ── 2. Tudo que já existe vira trava ─────────────────────────────────
  const { data: existentes, error: erroLeitura } = await supabase
    .from('alocacoes')
    .select('colaborador_id, data, modalidade, unidade_id')
    .eq('geracao_id', geracao.id);
  if (erroLeitura) erro(volta, `Não foi possível ler a escala atual: ${mensagemErroBanco(erroLeitura)}`);

  const atuais = (existentes ?? []) as {
    colaborador_id: number; data: string; modalidade: Modalidade; unidade_id: number | null;
  }[];

  const travas = atuais.map(a => ({
    colaboradorId: a.colaborador_id,
    data: a.data,
    modalidade: a.modalidade,
    unidadeId: a.unidade_id,
  }));

  // Os dias que JÁ existem da própria pessoa não travam: é justamente o que
  // precisa ser decidido. Acontece quando alguém corrige a data de início para
  // antes da que usou na primeira inclusão.
  const travasDeOutros = travas.filter(t => t.colaboradorId !== colaboradorId);

  // ── 3. O motor, com as regras dela ───────────────────────────────────
  const resultado = simular(ctx, travasDeOutros);

  const novas = resultado.alocacoes.filter(a => a.colaboradorId === colaboradorId);
  if (novas.length === 0) {
    erro(
      volta,
      `O motor não alocou nenhum dia para ${pessoa.nome} a partir de ${formatarData(inicio)}. `
      + 'Confira o plano do mês dela — sem plano, não há regra de distribuição para aplicar.',
    );
  }

  // ── 4. A conferência que torna "não mexe em ninguém" verificável ─────
  //
  // As travas deveriam bastar. Deveriam não é o suficiente para uma escala que
  // a equipe já está usando: um dia de outra pessoa que mude aqui é alguém
  // que vai ao trabalho no lugar errado. Então o resultado é comparado com o
  // que estava gravado, e qualquer divergência cancela a inclusão inteira.
  const comoEstava = new Map(atuais
    .filter(a => a.colaborador_id !== colaboradorId)
    .map(a => [`${a.colaborador_id}|${a.data}`, `${a.modalidade}|${a.unidade_id ?? ''}`]));

  const divergencias: string[] = [];
  for (const a of resultado.alocacoes) {
    if (a.colaboradorId === colaboradorId) continue;
    const chave = `${a.colaboradorId}|${a.data}`;
    const antes = comoEstava.get(chave);
    const agora = `${a.modalidade}|${a.unidadeId ?? ''}`;
    if (antes !== undefined && antes !== agora) divergencias.push(`${chave}: ${antes} → ${agora}`);
  }

  if (divergencias.length > 0) {
    erro(
      volta,
      `A inclusão foi cancelada: ela mudaria ${divergencias.length} dia(s) de outras pessoas, `
      + 'e a escala já está publicada. Nada foi alterado.',
    );
  }

  // ── 5. Gravar só os dias dela ────────────────────────────────────────
  const linhas = novas.map(a => ({
    conta_id: sessao.conta.id,
    geracao_id: geracao.id,
    colaborador_id: colaboradorId,
    data: a.data,
    modalidade: a.modalidade,
    unidade_id: a.unidadeId,
    posto_id: a.postoId,
    travado: false,
  }));

  const { error: erroGravacao } = await supabase
    .from('alocacoes')
    .upsert(linhas, { onConflict: 'geracao_id,colaborador_id,data' });
  if (erroGravacao) erro(volta, `Não foi possível gravar os dias: ${mensagemErroBanco(erroGravacao)}`);

  // Dias dela que sobraram de uma inclusão anterior, fora da janela nova,
  // saem. Sem isto, corrigir a data de início para mais tarde deixaria para
  // trás os dias da data antiga — a pessoa apareceria escalada antes de
  // começar, e nada na tela explicaria por quê.
  await supabase
    .from('alocacoes')
    .delete()
    .eq('geracao_id', geracao.id)
    .eq('colaborador_id', colaboradorId)
    .lt('data', inicio);

  // ── 6. O resumo da geração passa a contar com ela ────────────────────
  //
  // `conflitos`, `alertas` e `aderencia` são do MÊS, e o mês mudou. Deixá-los
  // como estavam faria a tela de revisão afirmar que não há conflito enquanto
  // há — e o conflito que não aparece é o que vira falta de cobertura no dia.
  await supabase
    .from('geracoes')
    .update({
      conflitos: resultado.conflitos,
      alertas: resultado.alertas,
      aderencia: resultado.aderencia,
    })
    .eq('id', geracao.id);

  const conflitosDela = resultado.conflitos.filter(c => c.colaboradorId === colaboradorId).length;

  await registrarLog(
    sessao,
    'Colaborador incluído na escala',
    `${pessoa.nome} em ${formatarCompetencia(competencia)} a partir de ${formatarData(inicio)} · `
    + `${novas.length} dia(s)${conflitosDela ? ` · ${conflitosDela} conflito(s)` : ''}`,
  );

  revalidatePath('/', 'layout');
  redirect(
    `${volta}${volta.includes('?') ? '&' : '?'}competencia=${competencia}`
    + `&ok=${encodeURIComponent(
      `${pessoa.nome} entrou na escala a partir de ${formatarData(inicio)} — ${novas.length} dia(s) alocado(s).`
      + (conflitosDela ? ` Atenção: ${conflitosDela} conflito(s) na revisão.` : ''),
    )}`,
  );
}

/**
 * Tira alguém da escala a partir de uma data — o lado simétrico.
 *
 * Serve a quem sai no meio do mês. Hoje a saída é marcar o cadastro como
 * desligado, e isso apaga a pessoa do mês INTEIRO na próxima geração,
 * inclusive dos dias que ela de fato trabalhou: a escala passa a mentir sobre
 * o passado. Aqui o que se faz é fechar a janela, preservando o que já
 * aconteceu e liberando a cobertura dos dias seguintes.
 */
export async function encerrarNaEscala(formData: FormData) {
  const sessao = await getSessao();
  exigirPlanejamento(sessao.papel, VOLTA);

  const volta = rotaInterna(formData.get('volta'), VOLTA);
  const competencia = String(formData.get('competencia') ?? '');
  const colaboradorId = Number(formData.get('colaboradorId'));
  const ultimoDia = String(formData.get('ultimoDia') ?? '').trim();

  if (!/^\d{4}-\d{2}-01$/.test(competencia)) erro(volta, 'Competência inválida.');
  if (!colaboradorId) erro(volta, 'Selecione quem sai da escala.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ultimoDia)) erro(volta, 'Informe o último dia na escala.');

  const supabase = await createClient();
  const geracao = await getGeracaoAtual(competencia);
  if (!geracao) erro(volta, 'Não há escala gerada para esse mês.');
  exigirEditorDeEscala(sessao.papel, geracao.status, volta);

  const ctx = await carregarContextoMes(competencia, sessao.conta.id);
  const pessoa = ctx.colaboradores.find(c => c.id === colaboradorId);
  if (!pessoa) erro(volta, 'Colaborador não encontrado nesta área.');

  if (pessoa.inicioEscala && ultimoDia < pessoa.inicioEscala) {
    erro(volta, `${pessoa.nome} entra na escala em ${formatarData(pessoa.inicioEscala)}; o último dia não pode ser antes disso.`);
  }

  const { error: erroJanela } = await supabase
    .from('colaboradores')
    .update({ fim_escala: ultimoDia })
    .eq('id', colaboradorId);
  if (erroJanela) erro(volta, `Não foi possível definir o último dia: ${mensagemErroBanco(erroJanela)}`);

  // Os dias posteriores saem da geração vigente. Os anteriores ficam — é o
  // ponto inteiro desta ação.
  const { error: erroApagar, count } = await supabase
    .from('alocacoes')
    .delete({ count: 'exact' })
    .eq('geracao_id', geracao.id)
    .eq('colaborador_id', colaboradorId)
    .gt('data', ultimoDia);
  if (erroApagar) erro(volta, `Não foi possível liberar os dias: ${mensagemErroBanco(erroApagar)}`);

  await registrarLog(
    sessao,
    'Colaborador encerrado na escala',
    `${pessoa.nome} em ${formatarCompetencia(competencia)} até ${formatarData(ultimoDia)} · ${count ?? 0} dia(s) liberado(s)`,
  );

  revalidatePath('/', 'layout');
  redirect(
    `${volta}${volta.includes('?') ? '&' : '?'}competencia=${competencia}`
    + `&ok=${encodeURIComponent(
      `${pessoa.nome} sai da escala depois de ${formatarData(ultimoDia)} — ${count ?? 0} dia(s) liberado(s).`,
    )}`,
  );
}
