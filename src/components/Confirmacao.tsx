'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * A confirmação de que a ação deu certo.
 *
 * Por que flutuante, e não a faixa no topo da página que já existia: a faixa
 * aparece onde a página começa, e as ações acontecem onde a pessoa está — no
 * meio de uma tabela longa, no fim de um formulário. Salvar um feriado no
 * rodapé de Parâmetros punha a confirmação setecentos pixels acima, fora da
 * vista. Quem não vê confirmação nenhuma conclui que não gravou, e clica de
 * novo.
 *
 * Fica montado uma vez no layout e vale para toda tela: cada action que
 * termina em `?ok=` acende isto, sem a tela precisar saber que ele existe.
 *
 * ── Três decisões que parecem detalhe ─────────────────────────────────
 *
 * **Some sozinho.** Confirmação que exige clique para fechar cobra um clique
 * por ação — e são mais de cinquenta ações no sistema. O que se quer saber é
 * "deu certo?", e a resposta tem prazo de validade curto. Erro é o contrário:
 * continua na faixa fixa da página, porque precisa ser lido e resolvido.
 *
 * **O `ok` sai da URL.** Sem isso, atualizar a página reacende a confirmação
 * de uma ação feita dez minutos antes — e, pior, compartilhar o endereço
 * mostra a confirmação para outra pessoa. A limpeza usa `history.replaceState`
 * e não o roteador: `router.replace` dispararia navegação, que refaz o
 * carregamento da tela e briga com a restauração de rolagem.
 *
 * **Fica em pé enquanto o mouse está em cima.** Quem foi ler a mensagem não
 * pode vê-la sumir no meio da leitura.
 *
 * ── Por que a decisão depende da URL REAL, e não só do hook ───────────
 *
 * `useSearchParams` devolve o estado do roteador, e a limpeza acima mexe no
 * histórico do navegador sem avisá-lo: depois dela, o hook continua enxergando
 * o `ok` antigo. Comparar o VALOR para decidir se já mostrei aquela mensagem
 * parece resolver, e quebra no caso mais comum de todos — salvar duas vezes
 * seguidas produz a mesma frase, e a segunda confirmação nunca apareceria.
 *
 * Então a fonte da verdade é `window.location`: se o `ok` ainda está lá, é
 * porque esta navegação é nova e ninguém a consumiu. É estado externo ao
 * React, que é exatamente o que um efeito existe para sincronizar.
 */

const MS_VISIVEL = 4500;

export function Confirmacao() {
  const caminho = usePathname();
  const busca = useSearchParams();
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [pausado, setPausado] = useState(false);

  // Só para disparar o efeito a cada navegação; o valor que vale é o da URL.
  const okDoRoteador = busca.get('ok');

  const consumirDaUrl = useCallback(() => {
    const url = new URL(window.location.href);
    const ok = url.searchParams.get('ok');
    if (ok === null) return;

    url.searchParams.delete('ok');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);

    // `ok=1` é o valor genérico das actions que ainda não têm frase própria;
    // qualquer outro texto é a mensagem específica daquela ação e vale mais.
    setMensagem(ok === '1' ? 'Pronto! Alteração salva.' : ok);
    setPausado(false);
  }, []);

  useEffect(() => {
    // A decisão depende de `window.location`, que o React não enxerga na
    // renderização e que nem existe no servidor — então não dá para derivá-la
    // durante o render, como a regra pede. É sincronização com estado externo,
    // o caso que a própria regra abre como legítimo. Ver o cabeçalho.
    //
    // O comentário vem ANTES da diretiva de propósito: `disable-next-line`
    // vale para a linha seguinte, e com a explicação no meio ela cairia sobre
    // um comentário em vez de cair sobre a chamada.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    consumirDaUrl();
  }, [consumirDaUrl, caminho, okDoRoteador]);

  useEffect(() => {
    if (!mensagem || pausado) return;
    const t = setTimeout(() => setMensagem(null), MS_VISIVEL);
    return () => clearTimeout(t);
  }, [mensagem, pausado]);

  if (!mensagem) return null;

  return (
    <div
      className="esc-confirmacao"
      // `status` e não `alert`: o leitor de tela anuncia quando terminar o que
      // está falando, em vez de interromper. É confirmação, não emergência.
      role="status"
      aria-live="polite"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
    >
      <span className="esc-confirmacao__marca" aria-hidden="true">
        <svg width="15" height="15" viewBox="0 0 20 20" fill="none">
          <path
            d="M4.5 10.5l3.5 3.5 7.5-8"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="esc-confirmacao__texto">{mensagem}</span>
      <button
        type="button"
        className="esc-confirmacao__fechar"
        onClick={() => setMensagem(null)}
        aria-label="Fechar confirmação"
      >
        ×
      </button>
    </div>
  );
}
