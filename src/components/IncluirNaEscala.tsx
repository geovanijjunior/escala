'use client';

import { useMemo, useState } from 'react';
import { incluirNaEscala, encerrarNaEscala } from '@/app/actions-escala-parcial';

/**
 * Entrada e saída de pessoas numa escala já publicada.
 *
 * Existe porque admissão no meio do mês não tinha caminho. A escala estava
 * publicada e as duas saídas eram ruins: regerar o mês — que o devolve a
 * rascunho e tira da equipe a escala que ela já usava — ou lançar a pessoa dia
 * a dia pelo painel do calendário, à mão, ignorando home office, cota, unidade
 * fixa e rodízio.
 *
 * Cliente por causa de uma coisa só: a lista de quem está fora precisa reagir
 * ao que se digita na busca. Setenta e nove nomes num `<select>` é uma rolagem
 * que ninguém faz até o fim — e a pessoa procurada é sempre a última.
 */

export interface PessoaDaInclusao {
  id: number;
  nome: string;
  matricula: string;
  equipe: string;
  /** Quantos dias ela já tem nesta geração. Zero = está fora. */
  dias: number;
  /** A data já definida na ficha, quando houver. */
  inicioEscala: string | null;
  fimEscala: string | null;
  temPlano: boolean;
}

export function IncluirNaEscala({
  competencia, pessoas, primeiroDia, ultimoDia, volta,
}: {
  competencia: string;
  pessoas: PessoaDaInclusao[];
  primeiroDia: string;
  ultimoDia: string;
  volta: string;
}) {
  const [busca, setBusca] = useState('');
  const [escolhida, setEscolhida] = useState<number | null>(null);

  const fora = useMemo(() => pessoas.filter(p => p.dias === 0), [pessoas]);
  const dentro = useMemo(() => pessoas.filter(p => p.dias > 0), [pessoas]);

  const termo = busca.trim().toLowerCase();
  const candidatas = useMemo(() => {
    const base = termo ? pessoas : fora;
    return base.filter(p =>
      !termo
      || p.nome.toLowerCase().includes(termo)
      || p.matricula.toLowerCase().includes(termo)
      || p.equipe.toLowerCase().includes(termo));
  }, [pessoas, fora, termo]);

  const pessoa = pessoas.find(p => p.id === escolhida) ?? null;

  // Hoje, quando cai dentro do mês. É o caso de quase toda inclusão — alguém
  // que chegou e precisa entrar agora. Fora do mês corrente, o dia 1º.
  const hoje = new Date().toISOString().slice(0, 10);
  const padrao = hoje >= primeiroDia && hoje <= ultimoDia ? hoje : primeiroDia;

  return (
    <div className="px-4 py-4 space-y-3">
      {fora.length === 0 ? (
        <p className="esc-ajuda">
          Todo colaborador ativo desta área já está na escala do mês. Use a busca abaixo para
          corrigir a data de entrada de alguém, ou para encerrar a participação de quem está saindo.
        </p>
      ) : (
        <p className="esc-ajuda">
          <strong>{fora.length}</strong> colaborador(es) ativo(s) estão <strong>fora</strong> da escala
          deste mês. A inclusão roda o motor com as regras da pessoa — home office, distribuição entre
          unidades, unidade fixa, cota — e <strong>não altera nenhum dia de quem já está escalado</strong>.
        </p>
      )}

      <input
        type="search"
        className="esc-input"
        style={{ maxWidth: 360 }}
        placeholder="Procurar por nome, matrícula ou equipe"
        value={busca}
        onChange={e => setBusca(e.target.value)}
      />

      <div className="tabela-rolo overflow-x-auto">
        <table className="esc-tabela">
          <thead>
            <tr>
              <th>Pessoa</th>
              <th>Equipe</th>
              <th>Na escala</th>
              <th>Plano do mês</th>
              <th className="text-right">Ação</th>
            </tr>
          </thead>
          <tbody>
            {candidatas.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center py-6" style={{ color: 'var(--muted)' }}>
                  {termo ? `Ninguém encontrado para "${busca}".` : 'Ninguém fora da escala.'}
                </td>
              </tr>
            ) : candidatas.map(p => (
              <tr key={p.id} style={escolhida === p.id ? { background: 'var(--brand-50)' } : undefined}>
                <td>
                  <div className="font-medium">{p.nome}</div>
                  <div className="text-[10.5px] esc-num" style={{ color: 'var(--muted)' }}>{p.matricula}</div>
                </td>
                <td style={{ color: 'var(--muted)' }}>{p.equipe}</td>
                <td>
                  {p.dias === 0
                    ? <span className="esc-badge" style={{ color: 'var(--rose)', background: 'var(--rose-bg)' }}>fora</span>
                    : <span style={{ color: 'var(--muted)' }}>{p.dias} dia(s)</span>}
                  {p.inicioEscala && (
                    <div className="text-[10.5px]" style={{ color: 'var(--muted)' }}>
                      desde {p.inicioEscala.split('-').reverse().join('/')}
                    </div>
                  )}
                  {p.fimEscala && (
                    <div className="text-[10.5px]" style={{ color: 'var(--muted)' }}>
                      até {p.fimEscala.split('-').reverse().join('/')}
                    </div>
                  )}
                </td>
                <td>
                  {p.temPlano
                    ? <span style={{ color: 'var(--muted)' }}>definido</span>
                    // Sem plano o motor não tem regra de distribuição para
                    // aplicar, e a inclusão não alocaria nada. Melhor dizer
                    // antes do que devolver "nenhum dia alocado" depois.
                    : <span style={{ color: 'var(--rose)' }}>sem plano — defina antes</span>}
                </td>
                <td className="text-right">
                  <button
                    type="button"
                    className="esc-btn esc-btn-outline esc-btn-sm"
                    onClick={() => setEscolhida(escolhida === p.id ? null : p.id)}
                  >
                    {escolhida === p.id ? 'Fechar' : p.dias === 0 ? 'Incluir' : 'Ajustar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pessoa && (
        <div className="esc-card px-4 py-3.5 space-y-3" style={{ borderLeft: '3px solid var(--brand-600)' }}>
          <div className="text-[13px] font-semibold">{pessoa.nome}</div>

          <form action={incluirNaEscala} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="competencia" value={competencia} />
            <input type="hidden" name="colaboradorId" value={pessoa.id} />
            <input type="hidden" name="volta" value={volta} />
            <label className="flex flex-col gap-1">
              <span className="esc-rotulo">Entra na escala em</span>
              <input
                type="date"
                name="inicio"
                className="esc-input"
                required
                min={primeiroDia}
                max={ultimoDia}
                defaultValue={pessoa.inicioEscala ?? padrao}
              />
            </label>
            <button type="submit" className="esc-btn" disabled={!pessoa.temPlano}>
              {pessoa.dias === 0 ? 'Incluir na escala' : 'Refazer a partir desta data'}
            </button>
            <span className="text-[11.5px]" style={{ color: 'var(--muted)' }}>
              Não é a admissão: é o primeiro dia em que ela entra na escala.
            </span>
          </form>

          {pessoa.dias > 0 && (
            <form action={encerrarNaEscala} className="flex flex-wrap items-end gap-2 pt-2"
                  style={{ borderTop: '1px solid var(--borda)' }}>
              <input type="hidden" name="competencia" value={competencia} />
              <input type="hidden" name="colaboradorId" value={pessoa.id} />
              <input type="hidden" name="volta" value={volta} />
              <label className="flex flex-col gap-1">
                <span className="esc-rotulo">Último dia na escala</span>
                <input
                  type="date"
                  name="ultimoDia"
                  className="esc-input"
                  required
                  min={pessoa.inicioEscala ?? primeiroDia}
                  max={ultimoDia}
                  defaultValue={pessoa.fimEscala ?? ultimoDia}
                />
              </label>
              <button type="submit" className="esc-btn esc-btn-outline">Encerrar na escala</button>
              <span className="text-[11.5px]" style={{ color: 'var(--muted)' }}>
                Para quem sai no meio do mês. Os dias já trabalhados ficam; os seguintes são liberados.
              </span>
            </form>
          )}
        </div>
      )}

      {dentro.length > 0 && !termo && (
        <p className="esc-ajuda">
          Procure pelo nome para ajustar a data de quem já está na escala ({dentro.length} pessoa(s)).
        </p>
      )}
    </div>
  );
}
