import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Quem pode ser gestor de uma equipe ou de uma pessoa.
 *
 * Os dois seletores de gestor — o da equipe, em Parâmetros, e o da ficha do
 * colaborador — listavam TODO MUNDO da área. Escolher ali um colaborador não
 * dava erro nenhum: a equipe ficava com um "gestor" que não enxerga a tela de
 * aprovação, e as solicitações dela paravam numa fila sem dono. O defeito só
 * aparece semanas depois, quando alguém pergunta por que o pedido não andou.
 *
 * A exceção existe pelo motivo oposto, e é a parte que não se vê de primeira:
 * quem JÁ ESTÁ atribuído continua na lista mesmo depois de perder o papel.
 * Sem ela, abrir a equipe para mudar o turno faria o `<select>` cair na
 * primeira opção, e salvar trocaria o gestor sem ninguém pedir e sem nada na
 * tela dizer. A mesma gravação que corrige uma coisa estragaria outra.
 */

export interface PerfilComPapel {
  id: string;
  papel: string | null;
}

export function gestoresPossiveis<T extends PerfilComPapel>(perfis: T[], atual: string | null): T[] {
  return perfis.filter(p => p.papel === 'gestor' || (!!atual && p.id === atual));
}

/** Sufixo para quem está na lista só por já estar atribuído. */
export function rotuloDeGestor(papel: string | null): string {
  return papel === 'gestor' ? '' : ' — já não é gestor';
}

/**
 * Confere, no servidor, que o gestor escolhido é mesmo um gestor.
 *
 * A lista filtrada da tela resolve o engano honesto; isto resolve o
 * formulário adulterado, que manda qualquer id. Não é zelo abstrato: o efeito
 * de pôr um colaborador como gestor é silencioso — nada falha, e as
 * solicitações daquela equipe passam a cair numa fila que ninguém enxerga.
 *
 * `atual` é o que já estava gravado, e passa mesmo não sendo mais gestor:
 * é a mesma exceção de `gestoresPossiveis`, e sem ela uma edição qualquer da
 * equipe seria recusada por causa de um rebaixamento antigo.
 *
 * Devolve a mensagem de erro, ou `null` quando está tudo bem. A leitura corre
 * sob RLS, então um id de outra área volta vazio e é recusado pelo mesmo
 * caminho de quem não é gestor.
 */
export async function erroDoGestor(
  supabase: SupabaseClient,
  gestorId: string | null,
  atual: string | null,
): Promise<string | null> {
  if (!gestorId) return null;
  if (atual && gestorId === atual) return null;

  const { data } = await supabase.from('perfis').select('nome, papel').eq('id', gestorId).maybeSingle();
  const perfil = data as { nome: string; papel: string } | null;
  if (!perfil) return 'O gestor escolhido não existe nesta área.';
  if (perfil.papel !== 'gestor') {
    return `${perfil.nome} não tem o papel de gestor. Mude o papel em Usuários antes de atribuir a equipe.`;
  }
  return null;
}
