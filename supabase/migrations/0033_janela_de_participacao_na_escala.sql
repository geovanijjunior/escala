-- =====================================================================
-- 0033 — Janela de participação na escala
-- =====================================================================
--
-- Quando a pessoa ENTRA na escala, e quando sai dela.
--
-- O buraco que isto fecha: alguém admitido no dia 10 não tinha como entrar na
-- escala de um mês já publicado. O motor aloca o mês inteiro ou nada, e a
-- única saída era regerar — o que devolve o mês a rascunho e tira da equipe a
-- escala que ela já estava usando para se organizar.
--
-- Por que uma coluna nova, e não `admissao`
--
--   Porque não são a mesma data, e tratá-las como se fossem produz erro nos
--   dois sentidos. Quem é admitido numa quarta-feira costuma passar os
--   primeiros dias em integração, e só entra na escala na semana seguinte:
--   usar a admissão o escalaria cedo demais, e alguém contaria com uma pessoa
--   que não está lá. O contrário também acontece — alguém transferido de outra
--   área já está na empresa há anos e entra na escala hoje.
--
--   `admissao` é ficha, é dado de RH, e já existe. `inicio_escala` é operação.
--
-- Por que a saída vem junto
--
--   É o mesmo mecanismo, e a metade que falta aparece no primeiro desligamento
--   do mês. Hoje quem é desligado vira `status = 'desligado'` e some do mês
--   INTEIRO, inclusive dos dias que trabalhou antes de sair — a escala passa a
--   mentir sobre o passado. `fim_escala` permite dizer "trabalhou até o dia
--   14", e a geração do mês preserva esses dias.
--
--   Nada disso muda sozinho: as duas colunas nascem nulas, e nulo significa o
--   comportamento de hoje — participa do mês inteiro. Nenhum cadastro
--   existente muda de resultado.
-- =====================================================================

alter table colaboradores
  add column if not exists inicio_escala date,
  add column if not exists fim_escala    date;

comment on column colaboradores.inicio_escala is
  'Primeiro dia em que a pessoa entra na escala. Nulo = desde sempre. NÃO é a admissão: quem entra no dia 10 pode começar a escalar só na semana seguinte.';

comment on column colaboradores.fim_escala is
  'Último dia em que a pessoa entra na escala. Nulo = até quando durar. Permite preservar os dias já trabalhados por quem sai no meio do mês.';

-- Uma janela que termina antes de começar não é um engano de digitação que se
-- descobre depois: é uma pessoa que nunca aparece em escala nenhuma, sem erro
-- em lugar nenhum. O banco recusa.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'colaboradores_janela_valida') then
    alter table colaboradores
      add constraint colaboradores_janela_valida
      check (inicio_escala is null or fim_escala is null or fim_escala >= inicio_escala);
  end if;
end $$;

-- O cache de esquema do PostgREST não percebe DDL sozinho.
notify pgrst, 'reload schema';
