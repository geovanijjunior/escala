import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessao, ehPlanejamento, podeEditarEscala } from '@/lib/sessao';
import {
  carregarContextoMes, getGeracaoAtual, listarAlocacoes, listarAlteracoesPendentes,
  listarOcorrencias,
} from '@/lib/data/escalas';
import { conferirAlocacoes } from '@/lib/domain/escalas/conferencia';
import {
  DIAS_ABREV, addDias, diaSemana, diasNoMes, formatarCompetencia, formatarData, iso,
} from '@/lib/domain/escalas/datas';
import type { Alocacao, Modalidade } from '@/lib/domain/escalas/tipos';
import { MODALIDADES, STATUS_GERACAO } from '@/lib/domain/escalas/constantes';
import { competenciaDaBusca, comFiltros, texto, type Busca } from '@/lib/pagina';
import { mudarStatusEscala } from '@/app/actions-geracao';
import { Abas, Aviso, Bloco, Pill, Vazio, aparencia } from '@/components/Ui';
import { SeletorMes } from '@/components/SeletorMes';
import { AlteracoesPendentes } from '@/components/AlteracoesPendentes';
import { FiltrosAuto } from '@/components/FiltrosAuto';
import { GradeDoMes } from '@/components/GradeDoMes';
import { DetalheDoDia } from '@/components/DetalheDoDia';
import { AjusteDoColaborador } from '@/components/AjusteDoColaborador';
import { IncluirNaEscala, type PessoaDaInclusao } from '@/components/IncluirNaEscala';

export default async function CalendarioPage({ searchParams }: { searchParams: Promise<Busca> }) {
  const busca = await searchParams;
  const sessao = await getSessao();
  // O Administrador da Área cuida de cadastro, não de escala. As telas de
  // operação ficam fora do alcance dele mesmo quando a RLS deixaria ler.
  if (sessao.papel === 'admin_local') redirect('/');
  // O colaborador tem a própria tela de mês. Aqui a RLS já lhe entregava só as
  // próprias alocações — ou seja, um calendário de equipe com uma pessoa só, e
  // uma contagem de ocupação que pareceria a da unidade sem ser. É o mesmo
  // desvio que /ocupacao já fazia, e que faltava aqui.
  if (sessao.papel === 'colaborador') redirect('/minha-escala');
  const competencia = competenciaDaBusca(busca);
  const planeja = ehPlanejamento(sessao.papel);

  const ctx = await carregarContextoMes(competencia, sessao.conta.id);
  const geracao = await getGeracaoAtual(competencia);

  const [ano, mes] = [ctx.ano, ctx.mes];
  const nDias = diasNoMes(ano, mes);

  /**
   * Férias e ausências como alocações, para o mês que ainda não foi gerado.
   *
   * Elas não dependem da escala: vêm de solicitação aprovada e já são fato
   * antes de qualquer geração. Sem isto, o mês sem escala aparecia
   * completamente vazio, e quem ia montar dezembro em novembro não tinha onde
   * ver quem já estava de férias em dezembro — a informação existia, mas só
   * dentro de Planos, uma pessoa por vez.
   *
   * Quando a escala existe (rascunho ou publicada), o motor já emite essas
   * modalidades e não há nada a sintetizar.
   */
  const ausenciasComoAlocacoes: Alocacao[] = ctx.ausencias.flatMap(a =>
    Array.from({ length: a.dias }, (_, i) => addDias(a.inicio, i))
      .filter(d => d >= competencia && d <= iso(ano, mes, nDias))
      .map(data => ({
        colaboradorId: a.colaboradorId,
        data,
        modalidade: (a.tipo === 'FERIAS' ? 'FERIAS' : 'FOLGA') as Modalidade,
        unidadeId: null,
        travado: false,
        postoId: null,
      })),
  );

  /**
   * As mesmas ausências, com o que elas SÃO.
   *
   * `Alocacao` só sabe dizer FERIAS ou FOLGA, e a segunda engloba folga,
   * licença e atestado — três coisas que se decidem de formas diferentes e que
   * a tela mostrava com a mesma cor e o mesmo nada escrito. Quem olhava o mês
   * via "Eduardo" num dia e não sabia se ele estava de férias, de licença
   * paternidade ou com atestado; para descobrir, ia a Planos, uma pessoa por
   * vez — que é exatamente o caminho que este bloco existe para poupar.
   */
  const periodosFora = ctx.ausencias
    .filter(a => addDias(a.inicio, a.dias - 1) >= competencia && a.inicio <= iso(ano, mes, nDias))
    .map(a => ({
      id: a.id,
      colaboradorId: a.colaboradorId,
      tipo: a.tipo,
      grupo: a.grupo,
      motivo: a.motivo,
      inicio: a.inicio,
      fim: addDias(a.inicio, a.dias - 1),
      dias: a.dias,
    }));

  const alocacoes = geracao ? await listarAlocacoes(geracao.id) : ausenciasComoAlocacoes;
  const vista = texto(busca, 'vista') || 'mes';

  /**
   * Quem pode entrar ou sair da escala deste mês.
   *
   * Conta os dias que cada pessoa já tem na geração vigente: zero significa
   * que ela está FORA, que é o caso de quem foi admitido depois da geração. A
   * contagem é feita aqui, sobre as alocações que a página já carregou, e não
   * numa consulta nova — seria a mesma leitura duas vezes.
   *
   * `temPlano` entra porque, sem plano do mês, o motor não tem regra de
   * distribuição para aplicar e a inclusão não alocaria nada. Dizer isso na
   * lista evita o clique que volta com "nenhum dia alocado".
   */
  const diasPorColab = new Map<number, number>();
  for (const a of alocacoes) diasPorColab.set(a.colaboradorId, (diasPorColab.get(a.colaboradorId) ?? 0) + 1);
  const comPlano = new Set(ctx.planos.map(p => p.colaboradorId));
  const equipesForaDaEscala = new Set(ctx.equipes.filter(e => !e.naEscala).map(e => e.id));

  const pessoasDaInclusao: PessoaDaInclusao[] = ctx.colaboradores
    .filter(c => c.status === 'ativo' && !equipesForaDaEscala.has(c.equipeId))
    .map(c => ({
      id: c.id,
      nome: c.nome,
      matricula: c.matricula,
      equipe: ctx.equipes.find(e => e.id === c.equipeId)?.nome ?? '—',
      dias: diasPorColab.get(c.id) ?? 0,
      inicioEscala: c.inicioEscala,
      fimEscala: c.fimEscala,
      temPlano: comPlano.has(c.id),
    }))
    .sort((a, b) => (a.dias === 0 ? 0 : 1) - (b.dias === 0 ? 0 : 1) || a.nome.localeCompare(b.nome, 'pt-BR'));

  // Sem dia na URL, abre no de hoje — quando hoje cai no mês exibido. Chegar
  // no calendário e ter de clicar na data atual para ver quem está trabalhando
  // agora é um passo que o sistema podia ter dado sozinho.
  const hojeIso = iso(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  const hojeEhDesteMes = hojeIso.slice(0, 7) === competencia.slice(0, 7);
  const dia = texto(busca, 'dia') || (hojeEhDesteMes ? hojeIso : '');

  const equipeFiltro = Number(texto(busca, 'equipe')) || null;
  const turnoFiltro = texto(busca, 'turno');
  const modalidadeFiltro = texto(busca, 'modalidade');
  const nomeFiltro = texto(busca, 'q').toLowerCase();

  const visiveis = ctx.colaboradores.filter(c => {
    if (equipeFiltro && c.equipeId !== equipeFiltro) return false;
    if (turnoFiltro && c.turno !== turnoFiltro) return false;
    if (nomeFiltro && !c.nome.toLowerCase().includes(nomeFiltro)) return false;
    return true;
  });
  const idsVisiveis = new Set(visiveis.map(c => c.id));

  const alocacoesFiltradas = alocacoes.filter(a => {
    if (!idsVisiveis.has(a.colaboradorId)) return false;
    if (!modalidadeFiltro) return true;
    if (modalidadeFiltro.startsWith('U:')) return a.modalidade === 'UNIDADE' && a.unidadeId === Number(modalidadeFiltro.slice(2));
    return a.modalidade === modalidadeFiltro;
  });

  const porDia = new Map<string, typeof alocacoesFiltradas>();
  for (const a of alocacoesFiltradas) porDia.set(a.data, [...(porDia.get(a.data) ?? []), a]);

  // Os conflitos gravados em `geracao` descrevem a escala como ela saiu do
  // motor. Depois de qualquer movimento manual eles passam a descrever outra
  // escala: mover três pessoas para o Morumbi lotava a unidade e o cabeçalho
  // continuava anunciando "0 conflitos". Por isso a conferência roda sobre o
  // que está no banco agora, e não sobre a lembrança da geração.
  const { conflitos, alertas } = conferirAlocacoes({
    alocacoes,
    colaboradores: ctx.colaboradores,
    equipes: ctx.equipes,
    unidades: ctx.unidades,
    capacidades: ctx.capacidades,
    cotasEquipe: ctx.cotasEquipe,
    ausencias: ctx.ausencias,
    coberturaMinima: ctx.config.coberturaMinima,
  });

  const conflitosPorDia = new Map<string, number>();
  for (const c of conflitos) {
    if (c.data) conflitosPorDia.set(c.data, (conflitosPorDia.get(c.data) ?? 0) + 1);
  }

  const ocorrencias = await listarOcorrencias(competencia, iso(ano, mes, nDias));

  // Quem foi clicado na grade. Sem pessoa, abre-se o dia inteiro — que é a
  // outra pergunta legítima e continua a um clique do painel focado.
  const colabId = Number(texto(busca, 'colab')) || null;
  const emAjuste = colabId ? ctx.colaboradores.find(c => c.id === colabId) ?? null : null;
  const base = comFiltros(busca, {});
  const href = (m: Record<string, string | null>) => `/calendario${comFiltros(busca, m)}`;

  // Mês sem escala não é mês sem informação: as férias e as ausências já
  // aprovadas valem de qualquer forma. Antes esta tela era um beco — só o
  // aviso de que nada foi gerado —, e quem montava o mês seguinte tinha de ir
  // a Planos, um colaborador por vez, para descobrir quem estaria fora.
  if (!geracao) {
    return (
      <>
        <Cabecalho competencia={competencia} papel={sessao.papel} />
        <Bloco>
          <Vazio
            titulo={`Nenhuma escala gerada para ${formatarCompetencia(competencia)}`}
            desc={
              planeja
                ? 'Configure os planos do mês e rode a geração para ver o calendário aqui.'
                : 'Assim que o Planejamento publicar a escala deste mês, ela aparece aqui.'
            }
            acao={planeja ? <Link href={`/gerar?competencia=${competencia}`} className="esc-btn">Ir para a geração</Link> : undefined}
          />
        </Bloco>

        {periodosFora.length > 0 && (
          <Bloco
            titulo="Férias e ausências já aprovadas"
            desc="Valem independentemente da escala e a geração vai respeitá-las."
          >
            {/* Os mesmos filtros do calendário gerado, e pelos mesmos nomes de
                parâmetro: quem filtrou por equipe num mês e passa para outro
                sem escala não deve ver o filtro se perder no caminho. */}
            <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--line)' }}>
              <form className="flex flex-wrap items-end gap-3" method="get">
                <FiltrosAuto />
                <input type="hidden" name="competencia" value={competencia} />
                <label className="block">
                  <span className="esc-rotulo">Colaborador</span>
                  <input
                    name="q"
                    list="lista-fora"
                    defaultValue={texto(busca, 'q')}
                    placeholder="Todos — digite para filtrar"
                    autoComplete="off"
                    className="esc-input w-56"
                  />
                  <datalist id="lista-fora">
                    {ctx.colaboradores
                      .filter(c => periodosFora.some(f => f.colaboradorId === c.id))
                      .map(c => <option key={c.id} value={c.nome} />)}
                  </datalist>
                </label>
                <label className="block">
                  <span className="esc-rotulo">Equipe</span>
                  <select name="equipe" defaultValue={texto(busca, 'equipe')} className="esc-input w-44">
                    <option value="">Todas</option>
                    {ctx.equipes.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
                  </select>
                </label>
                <noscript>
                  <button type="submit" className="esc-btn esc-btn-outline esc-btn-sm">Aplicar</button>
                </noscript>
              </form>
            </div>
            <AusenciasDoMes
              ano={ano}
              mes={mes}
              nDias={nDias}
              periodos={periodosFora.filter(f => idsVisiveis.has(f.colaboradorId))}
              colaboradores={ctx.colaboradores}
              equipes={ctx.equipes}
              feriados={ctx.feriados}
            />
          </Bloco>
        )}
      </>
    );
  }

  const statusCfg = STATUS_GERACAO[geracao.status];
  const podeEditar = podeEditarEscala(sessao.papel, geracao.status);
  const pendentes = podeEditar ? await listarAlteracoesPendentes(geracao.id) : [];

  return (
    <>
      <Cabecalho competencia={competencia} papel={sessao.papel} />
      <Aviso erro={texto(busca, 'erro') || undefined} ok={texto(busca, 'ok') || undefined} />

      {pendentes.length > 0 && (
        <AlteracoesPendentes
          volta="/calendario"
          itens={pendentes}
          competencia={competencia}
          conflitos={conflitos.length}
          alertas={alertas.length}
        />
      )}

      <Bloco
        titulo={`Escala de ${formatarCompetencia(competencia)}`}
        desc={`Versão ${geracao.versao} · ${geracao.escopo} · gerada por ${geracao.geradaPorNome}. ${conflitos.length} conflito(s) e ${alertas.length} alerta(s) no estado atual.`}
        acoes={
          <>
            <Pill cor={statusCfg.cor} bg={statusCfg.bg}>{statusCfg.label}</Pill>
            {planeja && geracao.status !== 'encerrada' && (
              <form action={mudarStatusEscala}>
                <input type="hidden" name="competencia" value={competencia} />
                <input type="hidden" name="volta" value="/calendario" />
                <input type="hidden" name="status" value={geracao.status === 'rascunho' ? 'publicada' : 'encerrada'} />
                <button type="submit" className={`esc-btn esc-btn-sm ${geracao.status === 'rascunho' ? '' : 'esc-btn-outline'}`}>
                  {geracao.status === 'rascunho' ? 'Publicar para a equipe' : 'Encerrar o mês'}
                </button>
              </form>
            )}
          </>
        }
      >
        <div className="px-4 py-3 flex flex-wrap items-end gap-3 border-b" style={{ borderColor: 'var(--line)' }}>
          <form className="flex flex-wrap items-end gap-3" method="get">
              <FiltrosAuto />
            <input type="hidden" name="competencia" value={competencia} />
            <input type="hidden" name="vista" value={vista} />
            <label className="block">
              <span className="esc-rotulo">Colaborador</span>
              {/* `list` dá a lista suspensa e a busca ao mesmo tempo, nativas:
                  digitar filtra os nomes, e a seta abre todos. Continua aceitando
                  texto livre, então buscar por parte do nome segue funcionando. */}
              <input
                name="q"
                list="lista-colaboradores"
                defaultValue={texto(busca, 'q')}
                placeholder="Todos — digite para filtrar"
                autoComplete="off"
                className="esc-input w-56"
              />
              <datalist id="lista-colaboradores">
                {ctx.colaboradores
                  .filter(c => c.status === 'ativo')
                  .map(c => <option key={c.id} value={c.nome} />)}
              </datalist>
            </label>
            <label className="block">
              <span className="esc-rotulo">Equipe</span>
              <select name="equipe" defaultValue={texto(busca, 'equipe')} className="esc-input w-44">
                <option value="">Todas</option>
                {ctx.equipes.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="esc-rotulo">Modalidade</span>
              <select name="modalidade" defaultValue={modalidadeFiltro} className="esc-input w-44">
                <option value="">Todas</option>
                {ctx.unidades.filter(u => u.ativa).map(u => <option key={u.id} value={`U:${u.id}`}>{u.nome}</option>)}
                {(Object.keys(MODALIDADES) as (keyof typeof MODALIDADES)[])
                  .filter(m => m !== 'DESCANSO')
                  .map(m => <option key={m} value={m}>{MODALIDADES[m].label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="esc-rotulo">Turno</span>
              <select name="turno" defaultValue={turnoFiltro} className="esc-input w-32">
                <option value="">Todos</option>
                <option value="D">Diurno</option>
                <option value="N">Noturno</option>
              </select>
            </label>
            <button type="submit" className="esc-btn esc-btn-outline esc-btn-sm">Aplicar</button>
            {(nomeFiltro || equipeFiltro || turnoFiltro || modalidadeFiltro) && (
              <Link href={`/calendario?competencia=${competencia}&vista=${vista}`} className="esc-btn esc-btn-ghost esc-btn-sm">
                Limpar
              </Link>
            )}
          </form>

          <div className="ml-auto">
            <Abas
              ativa={vista}
              itens={[
                { chave: 'mes', label: 'Calendário', href: href({ vista: 'mes', dia: null }) },
                { chave: 'grade', label: 'Grade do mês', href: href({ vista: 'grade', dia: null }) },
              ]}
            />
          </div>
        </div>

        {vista === 'grade' ? (
          <GradeDoMes
            editavel={podeEditar}
            ano={ano}
            mes={mes}
            competencia={competencia}
            colaboradores={visiveis}
            equipes={ctx.equipes}
            unidades={ctx.unidades}
            alocacoes={alocacoesFiltradas}
            feriados={ctx.feriados}
            capacidadeDia={Object.fromEntries(
              Array.from({ length: nDias }, (_, i) => {
                const data = iso(ano, mes, i + 1);
                return [data, Object.fromEntries(ctx.unidades.filter(u => u.ativa).map(u => {
                  const dow = diaSemana(ano, mes, i + 1);
                  const esp = ctx.capacidades.find(c => c.unidadeId === u.id && c.data === data);
                  const sem = ctx.capacidades.find(c => c.unidadeId === u.id && c.dow === dow);
                  const cfg = esp ?? sem ?? { total: u.capacidadeTotal, reservadas: u.capacidadeReservadas };
                  return [u.id, Math.max(0, cfg.total - cfg.reservadas)];
                }))];
              })
            )}
            baseHref={`/calendario${base}`}
          />
        ) : (
          <div className="p-3 sm:p-4">
            <div className="grid grid-cols-7 gap-1.5 mb-1.5">
              {DIAS_ABREV.map(d => (
                <div key={d} className="text-[10px] font-semibold uppercase tracking-wider text-center py-1" style={{ color: 'var(--faint)' }}>
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: diaSemana(ano, mes, 1) }, (_, i) => <div key={`v${i}`} />)}
              {Array.from({ length: nDias }, (_, i) => {
                const d = i + 1;
                const data = iso(ano, mes, d);
                const doDia = porDia.get(data) ?? [];
                const fimDeSemana = [0, 6].includes(diaSemana(ano, mes, d));
                const feriado = ctx.feriados[data];
                const conflitos = conflitosPorDia.get(data) ?? 0;
                const contagem = new Map<string, { label: string; sigla: string; cor: string; bg: string; n: number }>();
                for (const a of doDia) {
                  if (a.modalidade === 'DESCANSO') continue;
                  const chave = a.modalidade === 'UNIDADE' ? `U${a.unidadeId}` : a.modalidade;
                  const ap = aparencia(a.modalidade, a.unidadeId, ctx.unidades);
                  const atual = contagem.get(chave);
                  contagem.set(chave, { ...ap, n: (atual?.n ?? 0) + 1 });
                }
                const linhas = [...contagem.values()].sort((a, b) => b.n - a.n).slice(0, 4);

                return (
                  <Link
                    key={data}
                    href={href({ dia: data, vista: 'mes' })}
                    className="rounded-lg border p-1.5 min-h-[92px] flex flex-col gap-1 transition-colors hover:border-[color:var(--brand-600)]"
                    style={{
                      background: dia === data ? 'var(--brand-50)' : fimDeSemana || feriado ? 'var(--bg)' : 'var(--surface)',
                      borderColor: dia === data ? 'var(--brand-600)' : 'var(--line)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-[12px] font-semibold esc-num">{d}</span>
                      {conflitos > 0 && (
                        <span className="esc-badge esc-num" style={{ color: 'var(--rose)', background: 'var(--rose-bg)' }}>
                          {conflitos}
                        </span>
                      )}
                    </div>
                    {feriado && (
                      <span className="text-[9px] leading-tight truncate" style={{ color: 'var(--amber)' }} title={feriado}>
                        {feriado}
                      </span>
                    )}
                    <div className="space-y-0.5 mt-auto">
                      {linhas.map(l => (
                        <div key={l.sigla} className="flex items-center justify-between gap-1 text-[9.5px] font-semibold rounded px-1 py-px" style={{ background: l.bg, color: l.cor }}>
                          <span className="truncate">{l.sigla}</span>
                          <span className="esc-num">{l.n}</span>
                        </div>
                      ))}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </Bloco>

      {/* Entrada e saída de pessoas numa escala já publicada.
          Fica no calendário, e não em Gerar, porque é aqui que se olha o mês
          que está valendo — e é olhando para ele que se descobre que falta
          alguém. Só o Planejamento, e só enquanto o mês aceita alteração. */}
      {geracao && planeja && podeEditarEscala(sessao.papel, geracao.status) && (
        <Bloco
          id="incluir-na-escala"
          titulo="Quem entra e quem sai no meio do mês"
          desc="Inclui um colaborador numa escala já publicada, a partir de uma data, aplicando as regras dele. Os dias de quem já está escalado não mudam."
        >
          <IncluirNaEscala
            competencia={competencia}
            primeiroDia={competencia}
            ultimoDia={iso(ctx.ano, ctx.mes, diasNoMes(ctx.ano, ctx.mes))}
            volta="/calendario"
            pessoas={pessoasDaInclusao}
          />
        </Bloco>
      )}

      {/* Célula da grade clicada: o ajuste daquela pessoa naquele dia. A grade
          do calendário edita igual à da revisão da escala — era a mesma
          planilha, e só uma das duas respondia ao clique. */}
      {dia && emAjuste && (
        <AjusteDoColaborador
          colaborador={emAjuste}
          data={dia}
          competencia={competencia}
          alocacao={alocacoes.find(a => a.colaboradorId === emAjuste.id && a.data === dia) ?? null}
          doDia={alocacoes.filter(a => a.data === dia)}
          equipe={ctx.equipes.find(e => e.id === emAjuste.equipeId)}
          unidades={ctx.unidades}
          capacidades={ctx.capacidades}
          conflitos={conflitos.filter(c => c.data === dia)}
          alertas={alertas.filter(a => a.data === dia)}
          feriado={ctx.feriados[dia]}
          podeEditar={podeEditar}
          fecharHref={href({ dia: null, colab: null })}
          diaInteiroHref={href({ colab: null })}
          volta="/calendario"
        />
      )}

      {dia && !emAjuste && (
        <DetalheDoDia
          data={dia}
          competencia={competencia}
          alocacoes={alocacoes.filter(a => a.data === dia)}
          colaboradores={ctx.colaboradores}
          equipes={ctx.equipes}
          unidades={ctx.unidades}
          postos={ctx.postos}
          ocorrencias={ocorrencias.filter(o => o.data === dia)}
          capacidades={ctx.capacidades}
          // A conferência já rodou acima, sobre o que está no banco agora; aqui
          // só se recorta o dia aberto. Assim o estrago aparece no mesmo lugar
          // em que é feito, e não apenas no total do mês.
          conflitos={conflitos.filter(c => c.data === dia)}
          alertas={alertas.filter(a => a.data === dia)}
          feriado={ctx.feriados[dia]}
          podeEditar={podeEditarEscala(sessao.papel, geracao.status)}

          // Ocorrência é registro do que aconteceu, e nada acontece contra uma
          // escala que ninguém viu. Em rascunho o dia ainda é hipótese: o que
          // se faz ali é mover a alocação, não lançar o atraso de um turno que
          // pode nem existir na versão publicada.
          podeLancarOcorrencia={geracao.status !== 'rascunho'}
          fecharHref={`/calendario${comFiltros(busca, { dia: null })}`}
          volta="/calendario"
        />
      )}
    </>
  );
}

/**
 * Grade compacta de quem está fora, dia a dia, sem escala gerada.
 *
 * Não reaproveita a vista de mês porque aqui não há alocação para contar por
 * unidade — o que interessa é o nome de quem está fora, e são poucos por dia.
 */
/**
 * Cor e nome curto de cada natureza de ausência.
 *
 * Férias, folga, licença e atestado dividiam duas cores e nenhum rótulo. São
 * quatro decisões diferentes — uma se programa com meses, outra chega por
 * telefone na véspera — e quem monta o mês precisa distingui-las de relance,
 * que é a única coisa que um calendário faz bem.
 */
const NATUREZA: Record<string, { curto: string; cor: string; bg: string }> = {
  Férias:   { curto: 'FÉRIAS',  cor: '#B45309', bg: '#FEF3C7' },
  Folga:    { curto: 'FOLGA',   cor: '#0A6169', bg: '#D7F0F1' },
  Licença:  { curto: 'LICENÇA', cor: '#6D28D9', bg: '#EDE9FE' },
  Atestado: { curto: 'ATESTADO', cor: '#BE123C', bg: '#FFE4E9' },
  Outros:   { curto: 'OUTROS',  cor: '#526176', bg: '#F1F5F9' },
};

interface PeriodoFora {
  id: number;
  colaboradorId: number;
  tipo: 'FERIAS' | 'AUSENCIA';
  grupo: string;
  motivo: string;
  inicio: string;
  fim: string;
  dias: number;
}

/** Férias são o próprio grupo; as demais trazem o grupo da lista de ausências. */
const naturezaDe = (f: PeriodoFora) =>
  NATUREZA[f.tipo === 'FERIAS' ? 'Férias' : (f.grupo || 'Outros')] ?? NATUREZA.Outros;

function AusenciasDoMes({
  ano, mes, nDias, periodos, colaboradores, equipes, feriados,
}: {
  ano: number; mes: number; nDias: number;
  periodos: PeriodoFora[];
  colaboradores: { id: number; nome: string; equipeId: number }[];
  equipes: { id: number; nome: string }[];
  feriados: Record<string, string>;
}) {
  const porId = new Map(colaboradores.map(c => [c.id, c]));
  const equipePorId = new Map(equipes.map(e => [e.id, e.nome]));

  // Um período vira N dias no calendário, mas continua sendo UM período na
  // lista de baixo — é lá que cabe o motivo por extenso.
  const porDia = new Map<string, PeriodoFora[]>();
  for (const f of periodos) {
    for (let i = 0; i < f.dias; i++) {
      const d = addDias(f.inicio, i);
      if (d < iso(ano, mes, 1) || d > iso(ano, mes, nDias)) continue;
      porDia.set(d, [...(porDia.get(d) ?? []), f]);
    }
  }

  const detalhe = (f: PeriodoFora) => {
    const quem = porId.get(f.colaboradorId)?.nome ?? '—';
    const que = f.tipo === 'FERIAS' ? 'Férias' : [f.grupo, f.motivo].filter(Boolean).join(' — ');
    return `${quem} · ${que} · ${formatarData(f.inicio)} a ${formatarData(f.fim)} (${f.dias} dia(s))`;
  };

  if (periodos.length === 0) {
    return (
      <div className="px-4 py-6 text-[12.5px] text-center" style={{ color: 'var(--muted)' }}>
        Ninguém fora neste mês com os filtros escolhidos.
      </div>
    );
  }

  return (
    <>
      <div className="p-3 sm:p-4">
        <div className="grid grid-cols-7 gap-1.5 mb-1.5">
          {DIAS_ABREV.map(d => (
            <div key={d} className="text-[10px] font-semibold uppercase tracking-wider text-center py-1" style={{ color: 'var(--faint)' }}>
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: diaSemana(ano, mes, 1) }, (_, i) => <div key={`v${i}`} />)}
          {Array.from({ length: nDias }, (_, i) => {
            const d = i + 1;
            const data = iso(ano, mes, d);
            const fora = porDia.get(data) ?? [];
            const fimDeSemana = [0, 6].includes(diaSemana(ano, mes, d));
            return (
              <div
                key={data}
                className="rounded-lg border p-1.5 min-h-[76px] flex flex-col gap-1"
                style={{
                  background: fimDeSemana || feriados[data] ? 'var(--bg)' : 'var(--surface)',
                  borderColor: 'var(--line)',
                }}
              >
                <span className="text-[12px] font-semibold esc-num">{d}</span>
                <div className="space-y-0.5 mt-auto">
                  {fora.slice(0, 3).map(f => {
                    const n = naturezaDe(f);
                    return (
                      <div
                        key={f.id}
                        className="text-[9.5px] font-semibold rounded px-1 py-px flex items-baseline gap-1"
                        style={{ background: n.bg, color: n.cor }}
                        title={detalhe(f)}
                      >
                        <span className="truncate">{porId.get(f.colaboradorId)?.nome.split(' ')[0] ?? '—'}</span>
                        {/* A natureza vem junto do nome, e não só no `title`:
                            dica de mouse não existe no celular, e é lá que boa
                            parte desta tela é consultada. */}
                        <span className="ml-auto shrink-0 opacity-75 text-[8.5px]">{n.curto}</span>
                      </div>
                    );
                  })}
                  {fora.length > 3 && (
                    <div className="text-[9.5px]" style={{ color: 'var(--muted)' }}>+{fora.length - 3}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* O calendário mostra a forma do mês; a lista mostra o que cada ausência
          é. Uma pastilha de nove pixels não comporta "Licença — Paternidade",
          e era essa a informação que faltava para decidir qualquer coisa. */}
      <div className="border-t px-4 py-3" style={{ borderColor: 'var(--line)' }}>
        <span className="esc-rotulo">{periodos.length} período(s) no mês</span>
        <ul className="mt-1.5 divide-y" style={{ borderColor: 'var(--line)' }}>
          {[...periodos].sort((x, y) => x.inicio.localeCompare(y.inicio)).map(f => {
            const n = naturezaDe(f);
            const c = porId.get(f.colaboradorId);
            return (
              <li key={f.id} className="py-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[12.5px]">
                <span
                  className="text-[9.5px] font-semibold rounded px-1.5 py-px shrink-0"
                  style={{ background: n.bg, color: n.cor }}
                >
                  {n.curto}
                </span>
                <span className="font-medium">{c?.nome ?? '—'}</span>
                <span style={{ color: 'var(--muted)' }}>
                  {equipePorId.get(c?.equipeId ?? -1) ?? 'sem equipe'}
                </span>
                {f.tipo !== 'FERIAS' && f.motivo && (
                  <span style={{ color: 'var(--muted)' }}>· {f.motivo}</span>
                )}
                <span className="ml-auto esc-num" style={{ color: 'var(--muted)' }}>
                  {formatarData(f.inicio)} a {formatarData(f.fim)} · {f.dias} dia(s)
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

function Cabecalho({ competencia, papel }: { competencia: string; papel: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-[17px] font-semibold tracking-tight">Calendário da escala</h1>
        <p className="text-[12px] mt-0.5" style={{ color: 'var(--muted)' }}>
          {papel === 'gestor' ? 'Escala da sua equipe' : 'Escala completa'} · {formatarCompetencia(competencia)}
        </p>
      </div>
      <SeletorMes competencia={competencia} />
    </div>
  );
}
