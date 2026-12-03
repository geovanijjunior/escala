import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessao, podeCadastrar } from '@/lib/sessao';
import { createClient } from '@/lib/supabase/server';
import { getConfig, listarCargos, listarEquipes, listarFeriados, listarLogs, listarUnidades } from '@/lib/data/escalas';
import { DIAS_ABREV, dowDeIso, formatarCompetencia, formatarData } from '@/lib/domain/escalas/datas';
import { REGRAS_MOTOR, TURNOS, TURNOS_EM_ORDEM } from '@/lib/domain/escalas/constantes';
import { comFiltros, texto, type Busca } from '@/lib/pagina';
import { gestoresPossiveis, rotuloDeGestor } from '@/lib/gestores';
import {
  removerCapacidade, removerCotaEquipe, removerEquipe, removerFeriado, removerPosto,
  removerCargo, removerUnidade, salvarCapacidade, salvarCargo,
  salvarCotaEquipe, salvarEquipe, salvarFeriado, salvarParametros, salvarPosto, salvarUnidade,
  trazerFeriadosNacionais,
} from '@/app/actions-cadastros';
import { Abas, Aviso, Badge, Bloco, Vazio } from '@/components/Ui';
import { Volta } from '@/components/Volta';

const UTEIS = [1, 2, 3, 4, 5];

export default async function ParametrosPage({ searchParams }: { searchParams: Promise<Busca> }) {
  const busca = await searchParams;
  const sessao = await getSessao();
  if (!podeCadastrar(sessao.papel)) redirect('/');

  const supabase = await createClient();
  const [unidades, equipes, config, feriados, logs, capRes, perfisRes, cotaRes, postoRes, cargos, cargoUsoRes] = await Promise.all([
    listarUnidades(),
    listarEquipes(),
    getConfig(sessao.conta.id),
    listarFeriados(),
    listarLogs(50),
    supabase.from('capacidades').select('*'),
    supabase.from('perfis').select('id, nome, papel').order('nome'),
    supabase.from('cotas_equipe').select('*'),
    supabase.from('postos').select('*').order('nome'),
    listarCargos(),
    supabase.from('colaboradores').select('cargo'),
  ]);
  const capacidades = (capRes.data ?? []) as { id: number; unidade_id: number; dow: number | null; data: string | null; total: number; reservadas: number }[];
  const perfis = (perfisRes.data ?? []) as { id: string; nome: string; papel: string | null }[];
  const cotas = (cotaRes.data ?? []) as { id: number; unidade_id: number; equipe_id: number; dow: number | null; minimo: number }[];
  const postos = (postoRes.data ?? []) as { id: number; unidade_id: number; nome: string; vagas: number; ativo: boolean; equipe_id: number | null }[];

  // Quantas fichas citam cada cargo. Sai de uma leitura só, e não de uma por
  // linha da tabela: com trinta cargos seriam trinta consultas para mostrar
  // uma coluna.
  const pessoasPorCargo = new Map<string, number>();
  for (const linha of ((cargoUsoRes.data ?? []) as { cargo: string | null }[])) {
    const nome = linha.cargo ?? '';
    if (nome) pessoasPorCargo.set(nome, (pessoasPorCargo.get(nome) ?? 0) + 1);
  }

  const aba = texto(busca, 'aba') || 'unidades';
  const href = (a: string) => `/parametros${comFiltros(busca, { aba: a })}`;
  const editandoUnidade = unidades.find(u => u.id === Number(texto(busca, 'unidade')));
  const editandoEquipe = equipes.find(e => e.id === Number(texto(busca, 'equipe')));
  const editandoCargo = cargos.find(c => c.id === Number(texto(busca, 'cargo')));

  // O formulário de cadastro fica fechado por padrão e o estado vive na URL:
  // `?unidade=7` edita a de id 7, `?unidade=novo` abre em branco. Assim o botão
  // voltar desfaz a abertura, e a Server Action apaga o parâmetro ao gravar —
  // é isso que fecha o formulário depois de salvar.
  const criandoUnidade = texto(busca, 'unidade') === 'novo';
  const criandoEquipe = texto(busca, 'equipe') === 'novo';
  const formUnidadeAberto = Boolean(editandoUnidade) || criandoUnidade;
  const formEquipeAberto = Boolean(editandoEquipe) || criandoEquipe;
  const criandoCargo = texto(busca, 'cargo') === 'novo';
  const formCargoAberto = Boolean(editandoCargo) || criandoCargo;

  /**
   * Os demais formulários da tela — exceção de capacidade, cota, posto,
   * feriado e parâmetros do motor — seguem a mesma regra por um parâmetro só.
   *
   * Eles ficavam abertos abaixo de cada tabela, e a tela de Parâmetros virava
   * uma pilha de campos vazios em que era preciso caçar a tabela no meio.
   * Todos são de adicionar (a linha existente se remove, não se edita), menos
   * o do motor, que edita a configuração única e por isso mostra os valores em
   * leitura enquanto está fechado.
   */
  const formAberto = texto(busca, 'form');
  const abrirForm = (nome: string, ancora: string) =>
    `/parametros${comFiltros(busca, { form: nome })}#${ancora}`;
  const fecharForm = `/parametros${comFiltros(busca, { form: null })}`;

  return (
    <>
      <div>
        <h1 className="text-[17px] font-semibold tracking-tight">Parâmetros</h1>
        <p className="text-[12px] mt-0.5" style={{ color: 'var(--muted)' }}>
          Unidades, capacidade, equipes, feriados e as regras que o motor aplica.
        </p>
      </div>

      <Aviso erro={texto(busca, 'erro') || undefined} ok={texto(busca, 'ok') || undefined} />

      <Abas
        ativa={aba}
        itens={[
          { chave: 'unidades', label: 'Unidades e capacidade', href: href('unidades') },
          { chave: 'equipes', label: 'Equipes', href: href('equipes') },
          { chave: 'cargos', label: 'Cargos', href: href('cargos') },
          { chave: 'feriados', label: 'Feriados', href: href('feriados') },
          { chave: 'motor', label: 'Regras do motor', href: href('motor') },
          { chave: 'auditoria', label: 'Auditoria e LGPD', href: href('auditoria') },
        ]}
      />

      {aba === 'unidades' && (
        <>
          <Bloco
            id="bloco-unidades"
            titulo="Unidades"
            desc="Cada unidade tem uma capacidade total e um número de posições reservadas (visitantes, sala de reunião, etc.). O motor nunca aloca acima de total menos reservadas."
            acoes={!formUnidadeAberto && (
              <Link
                href={`/parametros${comFiltros(busca, { aba: 'unidades', unidade: 'novo' })}#bloco-unidades`}
                className="esc-btn esc-btn-sm"
              >
                Nova unidade
              </Link>
            )}
          >
            {unidades.length === 0 ? (
              <Vazio titulo="Nenhuma unidade cadastrada" desc="Cadastre ao menos uma unidade física antes de montar a primeira escala." />
            ) : (
              <div className="overflow-x-auto">
                <table className="esc-tabela">
                  <thead>
                    <tr>
                      <th>Unidade</th><th>Sigla</th>
                      <th className="text-right">Total</th>
                      <th className="text-right">Reservadas</th>
                      <th className="text-right">Operacionais</th>
                      <th>Situação</th><th />
                    </tr>
                  </thead>
                  <tbody>
                    {unidades.map(u => (
                      <tr key={u.id}>
                        <td className="font-medium" style={{ color: u.cor }}>{u.nome}</td>
                        <td><Badge cor={u.cor} bg={u.bg}>{u.sigla}</Badge></td>
                        <td className="text-right esc-num">{u.capacidadeTotal}</td>
                        <td className="text-right esc-num">{u.capacidadeReservadas}</td>
                        <td className="text-right esc-num font-semibold">{u.capacidadeTotal - u.capacidadeReservadas}</td>
                        <td>
                          {u.ativa
                            ? <Badge cor="var(--green)" bg="var(--green-bg)">Ativa</Badge>
                            : <Badge cor="var(--muted)" bg="var(--bg)">Inativa</Badge>}
                        </td>
                        <td className="text-right">
                          <div className="inline-flex items-center gap-2">
                            <Link href={`/parametros${comFiltros(busca, { unidade: String(u.id) })}`} className="esc-btn esc-btn-outline esc-btn-sm">
                              Editar
                            </Link>
                            {/* Mesma regra da equipe: desfaz cadastro errado, e
                                recusa unidade que já tenha base, escala ou
                                pedido apontando para ela. */}
                            <form action={removerUnidade} className="inline">
                              <Volta busca={busca} ancora="bloco-unidades" />
                              <input type="hidden" name="id" value={u.id} />
                              <button type="submit" className="esc-btn esc-btn-ghost esc-btn-sm">Remover</button>
                            </form>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Fechado por padrão — ver o comentário do formulário de equipes. */}
            {formUnidadeAberto && (
            <form action={salvarUnidade} className="px-4 py-3 border-t grid gap-3 sm:grid-cols-3 lg:grid-cols-4" style={{ borderColor: 'var(--line)' }}>
            <Volta busca={busca} ancora="bloco-unidades" />
              {editandoUnidade && <input type="hidden" name="id" value={editandoUnidade.id} />}
              <label className="block">
                <span className="esc-rotulo">Nome</span>
                <input name="nome" defaultValue={editandoUnidade?.nome} required className="esc-input" />
              </label>
              {/* O código sai do formulário: o banco o gera a partir do id
                  (migration 0018). Quem aparece na escala é a sigla. */}
              <label className="block">
                <span className="esc-rotulo">Sigla</span>
                <input name="sigla" defaultValue={editandoUnidade?.sigla} required className="esc-input" placeholder="MOR" />
              </label>
              <label className="block">
                <span className="esc-rotulo">Ordem</span>
                <input type="number" name="ordem" defaultValue={editandoUnidade?.ordem ?? unidades.length + 1} className="esc-input esc-num" />
              </label>
              <label className="block">
                <span className="esc-rotulo">Capacidade total</span>
                <input type="number" name="capacidadeTotal" min={0} defaultValue={editandoUnidade?.capacidadeTotal ?? 10} required className="esc-input esc-num" />
              </label>
              <label className="block">
                <span className="esc-rotulo">Posições reservadas</span>
                <input type="number" name="capacidadeReservadas" min={0} defaultValue={editandoUnidade?.capacidadeReservadas ?? 0} required className="esc-input esc-num" />
              </label>
              <label className="block">
                <span className="esc-rotulo">Cor</span>
                <input type="color" name="cor" defaultValue={editandoUnidade?.cor ?? '#1A4E93'} className="esc-input h-[34px] p-1" />
              </label>
              <label className="block">
                <span className="esc-rotulo">Cor de fundo</span>
                <input type="color" name="bg" defaultValue={editandoUnidade?.bg ?? '#DCEAF8'} className="esc-input h-[34px] p-1" />
              </label>
              <label className="flex items-center gap-2 text-[12.5px] pt-5">
                <input type="checkbox" name="ativa" defaultChecked={editandoUnidade?.ativa ?? true} /> Unidade ativa
              </label>
              <div className="flex items-end gap-2">
                <button type="submit" className="esc-btn">{editandoUnidade ? 'Salvar unidade' : 'Adicionar unidade'}</button>
                <Link href={`/parametros${comFiltros(busca, { unidade: null })}`} className="esc-btn esc-btn-ghost esc-btn-sm">
                  Cancelar
                </Link>
              </div>
            </form>
            )}
          </Bloco>

          {unidades.length > 0 && (
            <Bloco
              id="bloco-capacidade"
              titulo="Capacidade e posições reservadas por dia"
              desc="Sobrepõe a capacidade padrão da unidade num dia da semana (toda segunda, toda sexta…) ou numa data específica. Data exata tem precedência sobre dia da semana. É aqui que se diz 'na segunda eu guardo 2 posições'."
              acoes={formAberto !== 'capacidade' && (
                <Link href={abrirForm('capacidade', 'bloco-capacidade')} className="esc-btn esc-btn-sm">
                  Nova exceção
                </Link>
              )}
            >
              <div className="overflow-x-auto">
                <table className="esc-tabela">
                  <thead>
                    <tr>
                      <th>Unidade</th><th>Quando</th>
                      <th className="text-right">Total</th>
                      <th className="text-right">Reservadas</th>
                      <th className="text-right">Livres p/ escala</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {capacidades.length === 0 && (
                      <tr><td colSpan={6} className="text-center py-6" style={{ color: 'var(--muted)' }}>Nenhuma exceção cadastrada — todos os dias valem a capacidade padrão da unidade.</td></tr>
                    )}
                    {capacidades
                      .slice()
                      .sort((a, b) =>
                        a.unidade_id - b.unidade_id
                        || (a.dow ?? 9) - (b.dow ?? 9)
                        || (a.data ?? '').localeCompare(b.data ?? ''))
                      .map(c => (
                        <tr key={c.id}>
                          <td>{unidades.find(u => u.id === c.unidade_id)?.nome ?? '—'}</td>
                          <td style={{ color: 'var(--muted)' }}>
                            {c.data ? `Data ${formatarData(c.data)}` : `Toda ${DIAS_ABREV[c.dow ?? 0].toLowerCase()}`}
                          </td>
                          <td className="text-right esc-num">{c.total}</td>
                          <td className="text-right esc-num">{c.reservadas}</td>
                          <td className="text-right esc-num font-semibold">{c.total - c.reservadas}</td>
                          <td className="text-right">
                            <form action={removerCapacidade} className="inline">
            <Volta busca={busca} ancora="bloco-capacidade" />
                              <input type="hidden" name="id" value={c.id} />
                              <button type="submit" className="esc-btn esc-btn-ghost esc-btn-sm">Remover</button>
                            </form>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {formAberto === 'capacidade' && (
              <form action={salvarCapacidade} className="px-4 py-3 border-t flex flex-wrap items-end gap-3" style={{ borderColor: 'var(--line)' }}>
            <Volta busca={busca} ancora="bloco-capacidade" />
                <label className="block">
                  <span className="esc-rotulo">Unidade</span>
                  <select name="unidadeId" required className="esc-input w-44">
                    {unidades.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
                  </select>
                </label>
                <fieldset className="block">
                  <legend className="esc-rotulo">Dias da semana</legend>
                  <div className="flex gap-1">
                    {UTEIS.map(d => (
                      <label
                        key={d}
                        className="flex items-center gap-1.5 px-2 py-[7px] rounded-md border cursor-pointer text-[12px] select-none"
                        style={{ borderColor: 'var(--line-2)' }}
                      >
                        <input type="checkbox" name="dow" value={d} />
                        {DIAS_ABREV[d]}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="block">
                  <span className="esc-rotulo">ou Data</span>
                  <input type="date" name="data" className="esc-input w-40" />
                </label>
                <label className="block">
                  <span className="esc-rotulo">Total</span>
                  <input type="number" name="total" min={0} className="esc-input w-28 esc-num" placeholder="padrão" />
                </label>
                <label className="block">
                  <span className="esc-rotulo">Reservadas</span>
                  <input type="number" name="reservadas" min={0} defaultValue={0} className="esc-input w-24 esc-num" />
                </label>
                <button type="submit" className="esc-btn esc-btn-outline esc-btn-sm">Salvar</button>
                <Link href={fecharForm} className="esc-btn esc-btn-ghost esc-btn-sm">Cancelar</Link>
                <p className="text-[11.5px] w-full" style={{ color: 'var(--muted)' }}>
                  Marque quantos dias quiser — todos recebem os mesmos valores de uma vez.
                  Total em branco mantém a capacidade padrão da unidade, para quando só as reservadas mudam.
                  Salvar de novo um dia já cadastrado substitui o valor anterior; para voltar ao padrão, use <strong style={{ color: 'var(--text)' }}>Remover</strong> na linha.
                </p>
              </form>
              )}
            </Bloco>
          )}

          {unidades.length > 0 && equipes.length > 0 && (
            <Bloco
              id="bloco-cotas"
              titulo="Cota de posições por equipe"
              desc="O MÍNIMO de pessoas de cada equipe que precisa estar na unidade: no Morumbi, ao menos 3 técnicos 12x36 e 1 analista. O motor preenche essas vagas antes de distribuir o resto, e avisa quando não conseguir. Não é teto — quem limita quantos cabem é a capacidade da unidade."
              acoes={formAberto !== 'cota' && (
                <Link href={abrirForm('cota', 'bloco-cotas')} className="esc-btn esc-btn-sm">Nova cota</Link>
              )}
            >
              <div className="overflow-x-auto">
                <table className="esc-tabela">
                  <thead>
                    <tr>
                      <th>Unidade</th><th>Equipe</th><th>Quando</th>
                      <th className="text-right">Mínimo</th><th />
                    </tr>
                  </thead>
                  <tbody>
                    {cotas.length === 0 && (
                      <tr><td colSpan={5} className="text-center py-6" style={{ color: 'var(--muted)' }}>
                        Nenhum mínimo — a distribuição do plano de cada pessoa decide sozinha quem vai onde.
                      </td></tr>
                    )}
                    {cotas
                      .slice()
                      .sort((a, b) => a.unidade_id - b.unidade_id || a.equipe_id - b.equipe_id || (a.dow ?? -1) - (b.dow ?? -1))
                      .map(c => (
                        <tr key={c.id}>
                          <td>{unidades.find(u => u.id === c.unidade_id)?.nome ?? '—'}</td>
                          <td className="font-medium">{equipes.find(e => e.id === c.equipe_id)?.nome ?? '—'}</td>
                          <td style={{ color: 'var(--muted)' }}>
                            {c.dow === null ? 'Todos os dias' : `Toda ${DIAS_ABREV[c.dow].toLowerCase()}`}
                          </td>
                          <td className="text-right esc-num font-semibold">{c.minimo}</td>
                          <td className="text-right">
                            <form action={removerCotaEquipe} className="inline">
                              <Volta busca={busca} ancora="bloco-cotas" />
                              <input type="hidden" name="id" value={c.id} />
                              <button type="submit" className="esc-btn esc-btn-ghost esc-btn-sm">Remover</button>
                            </form>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {formAberto === 'cota' && (
              <form action={salvarCotaEquipe} className="px-4 py-3 border-t flex flex-wrap items-end gap-3" style={{ borderColor: 'var(--line)' }}>
                <Volta busca={busca} ancora="bloco-cotas" />
                <label className="block">
                  <span className="esc-rotulo">Unidade</span>
                  <select name="unidadeId" required className="esc-input w-44">
                    {unidades.map(u => (
                      <option key={u.id} value={u.id}>{u.nome}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="esc-rotulo">Equipe</span>
                  <select name="equipeId" required className="esc-input w-48">
                    {equipes.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
                  </select>
                </label>
                <fieldset className="block">
                  <legend className="esc-rotulo">Dias da semana</legend>
                  <div className="flex gap-1">
                    {UTEIS.map(d => (
                      <label
                        key={d}
                        className="flex items-center gap-1.5 px-2 py-[7px] rounded-md border cursor-pointer text-[12px] select-none"
                        style={{ borderColor: 'var(--line-2)' }}
                      >
                        <input type="checkbox" name="dow" value={d} />
                        {DIAS_ABREV[d]}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="block">
                  <span className="esc-rotulo">No mínimo quantas pessoas</span>
                  <input type="number" name="minimo" min={0} required className="esc-input w-36 esc-num" />
                </label>
                <button type="submit" className="esc-btn esc-btn-outline esc-btn-sm">Salvar cota</button>
                <Link href={fecharForm} className="esc-btn esc-btn-ghost esc-btn-sm">Cancelar</Link>
                <p className="text-[11.5px] w-full" style={{ color: 'var(--muted)' }}>
                  Nenhum dia marcado significa <strong style={{ color: 'var(--text)' }}>todos os dias</strong>; marcar um dia
                  cria uma exceção que vence o mínimo geral naquele dia. O mínimo é servido antes da distribuição
                  percentual, então ele pode trazer para a unidade alguém cujo plano do mês aponta para outro lugar —
                  o desvio aparece na aderência.
                </p>
              </form>
              )}
            </Bloco>
          )}

          {unidades.length > 0 && (
            <Bloco
              id="bloco-postos"
              titulo="Postos dentro das unidades"
              desc="Uma função exercida dentro da unidade — o Corpo Clínico dentro do Morumbi. Não é outra unidade: quem cobre o posto ocupa uma posição normal do Morumbi, então capacidade e rateio não mudam. A equipe define QUEM pode cobrir; quem de fato cobre e por quantos dias é definido no plano do mês de cada pessoa."
              acoes={formAberto !== 'posto' && (
                <Link href={abrirForm('posto', 'bloco-postos')} className="esc-btn esc-btn-sm">Novo posto</Link>
              )}
            >
              <div className="overflow-x-auto">
                <table className="esc-tabela">
                  <thead>
                    <tr><th>Posto</th><th>Dentro de</th><th>Equipe</th><th className="text-right">Vagas simultâneas</th><th>Situação</th><th /></tr>
                  </thead>
                  <tbody>
                    {postos.length === 0 && (
                      <tr><td colSpan={6} className="text-center py-6" style={{ color: 'var(--muted)' }}>
                        Nenhum posto cadastrado.
                      </td></tr>
                    )}
                    {postos.map(po => (
                      <tr key={po.id}>
                        <td className="font-medium">{po.nome}</td>
                        <td style={{ color: 'var(--muted)' }}>{unidades.find(u => u.id === po.unidade_id)?.nome ?? '—'}</td>
                        <td style={{ color: 'var(--muted)' }}>
                          {po.equipe_id
                            ? equipes.find(e => e.id === po.equipe_id)?.nome ?? '—'
                            : 'Qualquer equipe'}
                        </td>
                        <td className="text-right esc-num">{po.vagas}</td>
                        <td>
                          {po.ativo
                            ? <Badge cor="var(--green)" bg="var(--green-bg)">Ativo</Badge>
                            : <Badge cor="var(--muted)" bg="var(--bg)">Inativo</Badge>}
                        </td>
                        <td className="text-right">
                          <form action={removerPosto} className="inline">
                            <Volta busca={busca} ancora="bloco-postos" />
                            <input type="hidden" name="id" value={po.id} />
                            <button type="submit" className="esc-btn esc-btn-ghost esc-btn-sm">Remover</button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {formAberto === 'posto' && (
              <form action={salvarPosto} className="px-4 py-3 border-t flex flex-wrap items-end gap-3" style={{ borderColor: 'var(--line)' }}>
                <Volta busca={busca} ancora="bloco-postos" />
                <label className="block">
                  <span className="esc-rotulo">Nome do posto</span>
                  <input name="nome" required className="esc-input w-52" placeholder="Corpo Clínico" />
                </label>
                <label className="block">
                  <span className="esc-rotulo">Dentro da unidade</span>
                  <select name="unidadeId" required className="esc-input w-44">
                    {unidades.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
                  </select>
                </label>
                {/* Nulo continua valendo: posto aberto a qualquer equipe é como
                    eles existiam antes de a coluna nascer. */}
                <label className="block">
                  <span className="esc-rotulo">Equipe que cobre</span>
                  <select name="equipeId" className="esc-input w-52">
                    <option value="">Qualquer equipe</option>
                    {equipes.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="esc-rotulo">Vagas simultâneas</span>
                  <input type="number" name="vagas" min={1} defaultValue={1} required className="esc-input w-32 esc-num" />
                </label>
                <label className="flex items-center gap-2 text-[12.5px] pb-2">
                  <input type="checkbox" name="ativo" defaultChecked /> Ativo
                </label>
                <button type="submit" className="esc-btn esc-btn-outline esc-btn-sm">Adicionar posto</button>
                <Link href={fecharForm} className="esc-btn esc-btn-ghost esc-btn-sm">Cancelar</Link>
              </form>
              )}
            </Bloco>
          )}

          <Bloco
            id="bloco-motor"
            titulo="Motor"
            desc="Ajustes globais que mudam como o motor decide."
            acoes={formAberto !== 'motor' && (
              <Link href={abrirForm('motor', 'bloco-motor')} className="esc-btn esc-btn-sm">Editar parâmetros</Link>
            )}
          >
            {/* Fechado, este bloco MOSTRA os valores em vez de sumir: são dois
                números que se consulta muito mais do que se altera, e escondê-los
                atrás de um clique trocaria um formulário inútil por uma consulta
                a mais. Os outros formulários da tela somem porque não têm o que
                exibir quando ninguém está cadastrando. */}
            {formAberto !== 'motor' && (
              <dl className="px-4 py-3 flex flex-wrap gap-x-10 gap-y-2 text-[13px]">
                <div>
                  <dt className="esc-rotulo">Âncora do ciclo 12x36</dt>
                  <dd className="esc-num">{formatarCompetencia(config.cicloAncora)}</dd>
                </div>
                <div>
                  <dt className="esc-rotulo">Tolerância de aderência</dt>
                  <dd className="esc-num">{config.toleranciaAderencia} dia(s)</dd>
                </div>
                <div>
                  <dt className="esc-rotulo">Cobertura mínima por unidade</dt>
                  <dd className="esc-num">{config.coberturaMinima}</dd>
                </div>
              </dl>
            )}

            {formAberto === 'motor' && (
            <form action={salvarParametros} className="px-4 py-3 flex flex-wrap items-end gap-3">
            <Volta busca={busca} ancora="bloco-motor" />
              <label className="block">
                <span className="esc-rotulo">Âncora do ciclo 12x36</span>
                <input type="month" name="cicloAncoraMes" defaultValue={config.cicloAncora.slice(0, 7)} className="esc-input w-44" disabled />
                <input type="hidden" name="cicloAncora" value={config.cicloAncora} />
              </label>
              <label className="block">
                <span className="esc-rotulo">Tolerância de aderência (dias)</span>
                <input type="number" name="tolerancia" min={0} max={10} defaultValue={config.toleranciaAderencia} required className="esc-input w-32 esc-num" />
              </label>
              <label className="block">
                <span className="esc-rotulo">Cobertura mínima por unidade</span>
                <input type="number" name="cobertura" min={0} max={50} defaultValue={config.coberturaMinima} required className="esc-input w-32 esc-num" />
              </label>
              <button type="submit" className="esc-btn esc-btn-outline esc-btn-sm">Salvar parâmetros</button>
              <Link href={fecharForm} className="esc-btn esc-btn-ghost esc-btn-sm">Cancelar</Link>
              <p className="text-[11px] w-full" style={{ color: 'var(--muted)' }}>
                A âncora define a partir de qual mês a paridade par/ímpar do 12x36 é contada. Mudá-la desloca o ciclo
                de todo mundo, então ela fica travada aqui: altere direto em <code>config</code> se for mesmo
                necessário.
              </p>
            </form>
            )}
          </Bloco>
        </>
      )}

      {aba === 'equipes' && (
        <Bloco
          id="bloco-equipes"
          titulo="Equipes"
          desc="A equipe define o regime de trabalho e o gestor responsável pelas aprovações. Uma equipe fora da escala usa só o fluxo de solicitações: seus colaboradores não são alocados e não ocupam posição nas unidades."
          acoes={!formEquipeAberto && (
            <Link
              href={`/parametros${comFiltros(busca, { aba: 'equipes', equipe: 'novo' })}#bloco-equipes`}
              className="esc-btn esc-btn-sm"
            >
              Nova equipe
            </Link>
          )}
        >
          <div className="overflow-x-auto">
            <table className="esc-tabela">
              <thead>
                <tr><th>Equipe</th><th>Regime</th><th>Turno</th><th>Escala</th><th>Gestor</th><th /></tr>
              </thead>
              <tbody>
                {equipes.length === 0 && (
                  <tr><td colSpan={6} className="text-center py-6" style={{ color: 'var(--muted)' }}>Nenhuma equipe cadastrada.</td></tr>
                )}
                {equipes.map(e => (
                  <tr key={e.id}>
                    <td className="font-medium">{e.nome}</td>
                    <td style={{ color: 'var(--muted)' }}>{TURNOS[e.turno].label}</td>
                    <td>
                      {e.naEscala
                        ? <Badge cor="var(--green)" bg="var(--green-bg)">Entra</Badge>
                        : <Badge cor="var(--muted)" bg="var(--bg)">Fora</Badge>}
                    </td>
                    <td style={{ color: 'var(--muted)' }}>{perfis.find(p => p.id === e.gestorId)?.nome ?? '—'}</td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link href={`/parametros${comFiltros(busca, { aba: 'equipes', equipe: String(e.id) })}`} className="esc-btn esc-btn-outline esc-btn-sm">
                          Editar
                        </Link>
                        {/* Existe para desfazer cadastro errado, e só. A action
                            recusa equipe com gente ou com comunicado dirigido a
                            ela, dizendo o que fazer no lugar. */}
                        <form action={removerEquipe} className="inline">
                          <Volta busca={busca} ancora="bloco-equipes" />
                          <input type="hidden" name="id" value={e.id} />
                          <button type="submit" className="esc-btn esc-btn-ghost esc-btn-sm">Remover</button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Só aparece ao clicar em Editar ou em Nova equipe. Aberto o tempo
              todo, o formulário ficava embaixo da tabela parecendo parte dela —
              e, depois de salvar, seguia preenchido com o que acabara de ser
              gravado, o que se lê como "não salvou". */}
          {formEquipeAberto && (
          <form action={salvarEquipe} className="px-4 py-3 border-t flex flex-wrap items-end gap-3" style={{ borderColor: 'var(--line)' }}>
            <Volta busca={busca} ancora="bloco-equipes" />
            {editandoEquipe && <input type="hidden" name="id" value={editandoEquipe.id} />}
            {/* Sem campo de código: o banco o gera a partir do id (0018). */}
            <label className="block">
              <span className="esc-rotulo">Nome</span>
              <input name="nome" defaultValue={editandoEquipe?.nome} required className="esc-input w-56" />
            </label>
            {/* Sem campo de regime: desde a 0031 ele é da PESSOA. A equipe
                decidia 12x36 ou 5x2 para todo mundo dentro dela, e um time com
                plantonista e administrativo junto precisava ser partido em dois
                só para o sistema aceitar. O regime agora está na ficha de cada
                colaborador, e uma equipe pode misturar os dois. */}
            <label className="block">
              <span className="esc-rotulo">Turno</span>
              <select name="turno" defaultValue={editandoEquipe?.turno ?? 'D'} className="esc-input w-36">
                {TURNOS_EM_ORDEM.map(v => <option key={v} value={v}>{TURNOS[v].label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="esc-rotulo">Gestor</span>
              <select name="gestorId" defaultValue={editandoEquipe?.gestorId ?? ''} className="esc-input w-52">
                <option value="">Sem gestor</option>
                {/* Só quem tem o papel de gestor. A lista mostrava TODO MUNDO
                    da área — colaboradores inclusive —, e escolher ali um
                    colaborador não dava erro: a equipe ficava com um gestor
                    que não enxerga a tela de aprovação, e as solicitações
                    dela paravam numa fila sem dono.

                    Quem já está atribuído continua na lista mesmo depois de
                    perder o papel, marcado. Sem essa exceção, abrir a equipe
                    para mudar o turno faria o <select> cair na primeira opção
                    e o gestor seria trocado sem ninguém pedir. */}
                {gestoresPossiveis(perfis, editandoEquipe?.gestorId ?? null).map(p => (
                  <option key={p.id} value={p.id}>
                    {p.nome}{rotuloDeGestor(p.papel)}
                  </option>
                ))}
              </select>
            </label>
            {/* Marcado por padrão: a equipe nasce escalada, que é o caso comum.
                Desmarcar tira os colaboradores dela da geração — e, com isso,
                das posições das unidades. */}
            <label className="flex flex-col gap-1 text-[12.5px]">
              <span className="esc-rotulo">Escala</span>
              <span className="flex items-center gap-2 h-[34px]">
                <input type="checkbox" name="naEscala" defaultChecked={editandoEquipe?.naEscala ?? true} />
                Entra na escala
              </span>
            </label>
            <button type="submit" className="esc-btn">{editandoEquipe ? 'Salvar equipe' : 'Adicionar equipe'}</button>
            <Link href={`/parametros${comFiltros(busca, { aba: 'equipes', equipe: null })}`} className="esc-btn esc-btn-ghost esc-btn-sm">
              Cancelar
            </Link>
          </form>
          )}
        </Bloco>
      )}

      {aba === 'cargos' && (
        <Bloco
          id="bloco-cargos"
          titulo="Cargos"
          desc="Como a área chama cada função que exerce. É esta lista que aparece na ficha do colaborador e no cadastro de usuário. A ordem define como os cargos saem na lista — use-a para a hierarquia da operação, não para a ordem alfabética."
          acoes={!formCargoAberto && (
            <Link
              href={`/parametros${comFiltros(busca, { aba: 'cargos', cargo: 'novo' })}#bloco-cargos`}
              className="esc-btn esc-btn-sm"
            >
              Novo cargo
            </Link>
          )}
        >
          {cargos.length === 0 ? (
            <Vazio
              titulo="Nenhum cargo cadastrado"
              desc="Sem cargo na lista, a ficha do colaborador fica com o campo vazio. Cadastre os que a sua operação usa."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="esc-tabela">
                <thead>
                  <tr><th className="text-right">Ordem</th><th>Cargo</th><th className="text-right">Pessoas</th><th /></tr>
                </thead>
                <tbody>
                  {cargos.map(c => {
                    // Quantas pessoas estão neste cargo — a mesma conta que a
                    // remoção faz para recusar. Mostrar aqui evita descobrir o
                    // impedimento só depois de clicar em Remover.
                    const pessoas = pessoasPorCargo.get(c.nome) ?? 0;
                    return (
                      <tr key={c.id}>
                        <td className="text-right esc-num" style={{ color: 'var(--muted)' }}>{c.ordem}</td>
                        <td className="font-medium">{c.nome}</td>
                        <td className="text-right esc-num" style={{ color: pessoas ? undefined : 'var(--faint)' }}>
                          {pessoas || '—'}
                        </td>
                        <td className="text-right">
                          <div className="inline-flex items-center gap-2">
                            <Link
                              href={`/parametros${comFiltros(busca, { aba: 'cargos', cargo: String(c.id) })}#bloco-cargos`}
                              className="esc-btn esc-btn-outline esc-btn-sm"
                            >
                              Editar
                            </Link>
                            <form action={removerCargo} className="inline">
                              <Volta busca={busca} ancora="bloco-cargos" />
                              <input type="hidden" name="id" value={c.id} />
                              <button type="submit" className="esc-btn esc-btn-ghost esc-btn-sm">Remover</button>
                            </form>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {formCargoAberto && (
            <form action={salvarCargo} className="px-4 py-3 border-t flex flex-wrap items-end gap-3" style={{ borderColor: 'var(--line)' }}>
              <Volta busca={busca} ancora="bloco-cargos" />
              {editandoCargo && <input type="hidden" name="id" value={editandoCargo.id} />}
              <label className="block">
                <span className="esc-rotulo">Nome do cargo</span>
                <input name="nome" defaultValue={editandoCargo?.nome} required maxLength={60} className="esc-input w-64" />
              </label>
              <label className="block">
                <span className="esc-rotulo">Ordem</span>
                <input
                  type="number" name="ordem" min={0} max={999}
                  defaultValue={editandoCargo?.ordem ?? cargos.length + 1}
                  className="esc-input esc-num w-24"
                />
              </label>
              <button type="submit" className="esc-btn">{editandoCargo ? 'Salvar cargo' : 'Adicionar cargo'}</button>
              <Link href={`/parametros${comFiltros(busca, { aba: 'cargos', cargo: null })}`} className="esc-btn esc-btn-ghost esc-btn-sm">
                Cancelar
              </Link>
            </form>
          )}

          {/* Renomear não reescreve ficha: o cargo é gravado como texto na
              pessoa. Dizer isso aqui evita a descoberta pelo caminho ruim, que
              é renomear e depois achar que o sistema perdeu o dado. */}
          <p className="px-4 py-3 border-t text-[11.5px]" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
            Renomear um cargo muda só a lista de escolha — quem já está cadastrado continua com o nome antigo na ficha,
            até ser editado. Por isso a remoção é recusada enquanto houver gente no cargo.
          </p>
        </Bloco>
      )}

      {aba === 'feriados' && (
        <Bloco
          id="bloco-feriados"
          titulo="Feriados"
          desc="Os feriados nacionais do ano já vêm preenchidos; o cadastro manual cobre o resto — feriado municipal, aniversário da cidade, ponto facultativo que a empresa adota. Colaboradores 5x2 folgam automaticamente. Plantões 12x36 não são afetados: o feriado não desloca o ciclo."
          acoes={formAberto !== 'feriado' && (
            <Link href={abrirForm('feriado', 'bloco-feriados')} className="esc-btn esc-btn-sm">Novo feriado</Link>
          )}
        >
          <div className="overflow-x-auto max-h-[500px]">
            <table className="esc-tabela">
              <thead><tr><th>Data</th><th>Dia</th><th>Feriado</th><th /></tr></thead>
              <tbody>
                {feriados.length === 0 && (
                  <tr><td colSpan={4} className="text-center py-6" style={{ color: 'var(--muted)' }}>Nenhum feriado cadastrado.</td></tr>
                )}
                {feriados.map(f => (
                  <tr key={f.data}>
                    <td className="esc-num">{formatarData(f.data)}</td>
                    <td style={{ color: 'var(--muted)' }}>{DIAS_ABREV[dowDeIso(f.data)]}</td>
                    <td className="font-medium">{f.nome}</td>
                    <td className="text-right">
                      <form action={removerFeriado} className="inline">
            <Volta busca={busca} ancora="bloco-feriados" />
                        <input type="hidden" name="data" value={f.data} />
                        <button type="submit" className="esc-btn esc-btn-ghost esc-btn-sm">Remover</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <form
            action={trazerFeriadosNacionais}
            className="px-4 py-3 border-t flex flex-wrap items-end gap-3"
            style={{ borderColor: 'var(--line)' }}
          >
            <Volta busca={busca} ancora="bloco-feriados" />
            <label className="block">
              <span className="esc-rotulo">Trazer feriados nacionais de</span>
              <input
                type="number" name="ano" min={2000} max={2100}
                defaultValue={new Date().getFullYear()}
                required className="esc-input w-28 esc-num"
              />
            </label>
            <button type="submit" className="esc-btn esc-btn-outline esc-btn-sm">Trazer</button>
            <p className="text-[11px] w-full" style={{ color: 'var(--muted)' }}>
              Os nove feriados fixos mais a Sexta-feira Santa, calculada a partir da Páscoa. Repetir é seguro: o que
              já está cadastrado não é tocado, inclusive se você renomeou algum. Carnaval e Corpus Christi ficam de
              fora porque são ponto facultativo — cadastre-os acima se a operação os adota.
            </p>
          </form>

          {formAberto === 'feriado' && (
          <form action={salvarFeriado} className="px-4 py-3 border-t flex flex-wrap items-end gap-3" style={{ borderColor: 'var(--line)' }}>
            <Volta busca={busca} ancora="bloco-feriados" />
            <label className="block">
              <span className="esc-rotulo">Data</span>
              <input type="date" name="data" required className="esc-input w-40" />
            </label>
            <label className="block flex-1 min-w-[200px]">
              <span className="esc-rotulo">Nome</span>
              <input name="nome" required className="esc-input" placeholder="Ex.: Consciência Negra" />
            </label>
            <button type="submit" className="esc-btn esc-btn-outline esc-btn-sm">Adicionar feriado</button>
            <Link href={fecharForm} className="esc-btn esc-btn-ghost esc-btn-sm">Cancelar</Link>
            <p className="text-[11px] w-full" style={{ color: 'var(--muted)' }}>
              Cada data comporta um feriado. Salvar uma data que já existe <strong>substitui</strong> o
              nome dela — é assim que se corrige um cadastro errado. Para remover, use <strong>Remover</strong>
              na linha. Feriado novo não reescreve a escala já gerada: é preciso gerar de novo.
            </p>
          </form>
          )}
        </Bloco>
      )}

      {aba === 'motor' && (
        <Bloco titulo="Precedência das regras" desc="A ordem em que o motor decide cada dia. Regras rígidas nunca são violadas; as flexíveis são otimizadas no que sobra.">
          <ol className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {REGRAS_MOTOR.map(r => (
              <li key={r.n} className="px-4 py-3 flex gap-3">
                <span className="shrink-0 w-6 h-6 rounded-md grid place-items-center text-[11px] font-semibold esc-num" style={{ background: 'var(--brand-100)', color: 'var(--brand-800)' }}>
                  {r.n}
                </span>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[12.5px] font-semibold">{r.titulo}</span>
                    <Badge
                      cor={r.rigida ? 'var(--rose)' : 'var(--muted)'}
                      bg={r.rigida ? 'var(--rose-bg)' : 'var(--bg)'}
                    >
                      {r.rigida ? 'Rígida' : 'Flexível'}
                    </Badge>
                  </div>
                  <p className="text-[11.5px] mt-0.5 leading-snug" style={{ color: 'var(--muted)' }}>{r.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </Bloco>
      )}

      {aba === 'auditoria' && (
        <>
          <Bloco titulo="Log de auditoria" desc="Toda alteração relevante do módulo é gravada com autor e horário.">
            {logs.length === 0 ? (
              <Vazio titulo="Nada registrado ainda" desc="As ações do módulo aparecem aqui conforme forem executadas." />
            ) : (
              <div className="overflow-x-auto max-h-[520px]">
                <table className="esc-tabela">
                  <thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Detalhe</th></tr></thead>
                  <tbody>
                    {logs.map(l => (
                      <tr key={l.id}>
                        <td className="esc-num whitespace-nowrap" style={{ color: 'var(--muted)' }}>
                          {new Date(l.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="font-medium">{l.usuario_nome}</td>
                        <td>{l.acao}</td>
                        <td style={{ color: 'var(--muted)' }}>{l.detalhe}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Bloco>

          <Bloco titulo="Proteção de dados" desc="Como o módulo trata informação pessoal e de saúde.">
            <ul className="px-4 py-3 space-y-2 text-[12px] leading-relaxed" style={{ color: 'var(--muted)' }}>
              <li>
                <strong className="font-semibold" style={{ color: 'var(--text)' }}>Isolamento por conta.</strong>{' '}
                Todas as tabelas do módulo têm Row Level Security ligada por <code>conta_id</code>: nenhuma consulta
                atravessa contas, nem por acesso direto à API.
              </li>
              <li>
                <strong className="font-semibold" style={{ color: 'var(--text)' }}>Recorte por papel no banco.</strong>{' '}
                Gestor lê apenas colaboradores das equipes que gerencia; colaborador lê apenas a própria linha. Isso é
                política de RLS, não só filtro de tela — motivos de atestado não trafegam para quem não tem direito a
                vê-los.
              </li>
              <li>
                <strong className="font-semibold" style={{ color: 'var(--text)' }}>Rascunho não vaza.</strong>{' '}
                Uma escala em rascunho é invisível para o papel colaborador até ser publicada.
              </li>
              <li>
                <strong className="font-semibold" style={{ color: 'var(--text)' }}>Rastreabilidade.</strong>{' '}
                Decisões de solicitação guardam autor, horário e justificativa em trilha append-only; alterações de
                cadastro e geração ficam no log acima.
              </li>
              <li>
                Ausências por motivo de saúde são dado sensível. Defina uma política de retenção e revise
                periodicamente quem tem papel de Planejamento na conta.
              </li>
            </ul>
          </Bloco>
        </>
      )}
    </>
  );
}

