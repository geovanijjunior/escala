# Como a Jornada funciona hoje

**Documento para validação com a área — dezembro de 2026**

Este documento descreve o sistema de escala **como ele funciona hoje**, do
ponto de vista de quem usa. Não fala de tecnologia: fala do que cada pessoa
faz, em que ordem, o que o sistema faz sozinho e o que ele não deixa fazer.

Vamos reconstruir o sistema do zero. Antes disso, precisamos que vocês digam
o que está certo e o que está errado **do jeito que funciona hoje** — porque
tudo que não for apontado vai ser reconstruído igual.

---

## Como responder

Ao longo do documento há perguntas numeradas, assim: **(P-07)**. São os pontos
em que o sistema faz uma escolha que ninguém confirmou com vocês.

Não é preciso responder tudo. O mais útil é:

1. Ler a parte do seu dia a dia e dizer **o que está diferente da realidade**.
2. Responder as perguntas **(P-xx)** que forem do seu trabalho.
3. Apontar o que o sistema **não faz** e deveria fazer.

Pode escrever na margem, no e-mail, ou numa ligação. Qualquer forma serve.

---

## Parte 1 — O que o sistema faz, em uma página

A Jornada responde a uma pergunta: **quem trabalha onde, em cada dia do mês.**

Todo mês alguém do Planejamento monta a escala. Ela diz, para cada pessoa e
cada dia, se ela está numa unidade física, em home office, em trabalho
externo, de férias, de folga ou de descanso.

O sistema **monta essa escala sozinho**, a partir de três coisas:

- **O cadastro de cada pessoa** — equipe, cargo, horário, se pode fazer home
  office, qual a unidade base.
- **O plano do mês** — quanto por cento do tempo em cada unidade, quantos dias
  de home office, férias e ausências já conhecidas.
- **As regras da operação** — quantas pessoas cabem em cada unidade, quantas
  de cada equipe, qual a cobertura mínima.

Depois que o sistema monta, uma pessoa **revisa, ajusta à mão o que for
preciso, e publica**. A partir da publicação, a equipe enxerga a escala.

Durante o mês chegam **solicitações** (férias, folga, atestado, troca de
horário) e **ocorrências** (atraso, falta, saída antecipada). As solicitações
passam por uma triagem e uma aprovação; as aprovadas podem mudar a escala.

---

## Parte 2 — Quem usa, e o que cada um pode

| Quem é | O que vê no menu | O que faz |
| --- | --- | --- |
| **Colaborador** | Hoje · Minha escala · Minhas solicitações · Mural | Consulta a própria escala, vê os colegas da equipe, abre pedidos, lê comunicados. |
| **Gestor** | Indicadores · Escala · Ocupação · Aprovações · Mural | Tudo do colaborador, mais: vê a escala das equipes que gerencia, aprova ou recusa pedidos, ajusta a escala depois de publicada. |
| **Planejamento** | Montar a escala · Calendário · Ocupação · Solicitações · Mural · Indicadores · Usuários · Parâmetros | Opera o sistema inteiro: cadastros, plano do mês, geração, publicação, triagem de pedidos. |
| **Administrador da Área** | Indicadores · Usuários · Parâmetros | Cuida só de cadastro. **Não** mexe em escala. |
| **Administrador Geral** | Áreas | Cria áreas e nomeia o administrador de cada uma. Não vê escala de ninguém. |

> **(P-01)** Esses cinco perfis correspondem à realidade de vocês? Falta algum
> — por exemplo, alguém que só consulta, sem poder alterar nada? Sobra algum?

> **(P-02)** O **Administrador da Área** não mexe em escala, e o
> **Planejamento** não cria áreas. Na prática, é a mesma pessoa fazendo as
> duas coisas?

---

## Parte 3 — O dia a dia, tarefa por tarefa

### 3.1 — Planejamento: montar a escala do mês

**Quando:** uma vez por mês, antes de o mês começar.
**Onde:** menu **Montar a escala**.

A tela tem quatro passos, em ordem. Não dá para pular.

#### Passo 1 — Revisar o plano do mês

O sistema lista **todas as pessoas ativas** e mostra, de cada uma:

- a equipe e o regime (5x2 ou plantão 12x36)
- o ciclo do plantão naquele mês (dias pares ou ímpares)
- a distribuição entre unidades (ex.: 75% Morumbi, 25% Paulista)
- as unidades fixas por dia da semana (ex.: toda terça na Paulista)
- a regra de home office
- as férias e ausências já conhecidas

Quem estiver com algo faltando aparece marcado em vermelho, com o motivo:
*"Sem plano configurado para o mês"*, *"A distribuição soma 75% — precisa
somar 100%"*, *"Regime 12x36 sem ciclo definido"*.

**O sistema não deixa gerar a escala enquanto houver pendência.**

> **(P-03)** Hoje é preciso configurar o plano de **todas** as pessoas, todo
> mês. O sistema deixa copiar o plano do mês anterior de uma vez. Isso
> resolve, ou vocês precisariam de algo que simplesmente repete até alguém
> mudar?

> **(P-04)** A distribuição entre unidades só aceita **0%, 25%, 50%, 75% ou
> 100%**. Na prática vocês precisam de outras porcentagens?

#### Passo 2 — Gerar a escala

Um botão. O sistema distribui todo mundo pelos dias do mês.

Dá para gerar só **parte**: escolher algumas equipes, ou um intervalo de
datas. O que ficar de fora é congelado como está.

Quando termina, o sistema informa quantos **conflitos** e **alertas**
encontrou. Conflito é algo que não coube; alerta é algo que ficou fora do
ideal mas funciona.

#### Passo 3 — Revisar e ajustar

Aqui aparece a escala inteira numa grade: pessoas nas linhas, dias nas
colunas. É o passo mais importante.

Clicando em qualquer célula, dá para **mover a pessoa** para outra unidade,
para home office, para trabalho externo.

Todo ajuste feito à mão fica **travado**: se a escala for gerada de novo, o
sistema respeita o ajuste em vez de desfazê-lo.

> **(P-05)** Quanto tempo vocês gastam neste passo hoje? Quantos ajustes à
> mão costumam ser necessários num mês normal? Se forem muitos, há uma regra
> faltando no cálculo automático.

#### Passo 4 — Publicar

Até publicar, **nenhum colaborador enxerga a escala**. O gestor enxerga.

Publicar é o que libera a escala para a equipe.

> **(P-06)** O gestor ver a escala **antes** de publicada está certo? Ou ele
> também deveria ver só depois?

---

### 3.2 — Planejamento: mudar a escala depois de publicada

**Quando:** durante o mês, sempre que algo muda.
**Onde:** menu **Calendário**.

A escala publicada continua podendo ser alterada. A diferença é que agora
alguém já está contando com ela.

Quando você move uma pessoa numa escala publicada, o sistema **não avisa a
equipe na hora**. Ele guarda a alteração numa lista de "a comunicar". Você
continua ajustando o que precisar, e no fim clica para comunicar tudo de uma
vez.

É proposital: uma reorganização de dez linhas manda **um aviso**, não dez — e
nenhum deles descreve um estado intermediário que durou cinco minutos.

Dá para **descartar** os avisos sem desfazer as alterações. Nesse caso a
escala muda e a equipe não é avisada por aqui.

> **(P-07)** Hoje o aviso de mudança é dentro do sistema. A equipe precisaria
> receber por e-mail ou mensagem também?

---

### 3.3 — Planejamento: alguém entrou no meio do mês

**Quando:** admissão, transferência, alguém voltando de afastamento longo.
**Onde:** menu **Calendário**, bloco *"Quem entra e quem sai no meio do mês"*.

O sistema lista quem está **ativo e fora** da escala do mês. Você escolhe a
pessoa e informa **a partir de que dia** ela entra.

Essa data **não é a data de admissão**. Quem é admitido numa quarta costuma
passar os primeiros dias em integração e só entrar na escala na semana
seguinte.

O sistema então distribui os dias dela aplicando as regras dela — home office,
unidades, cota — **sem mexer em nenhum dia de quem já estava escalado**.

Para quem **sai** no meio do mês, existe o caminho inverso: informar o último
dia. Os dias já trabalhados ficam registrados; os seguintes são liberados.

> **(P-08)** Com que frequência isso acontece? E existe o caso de alguém
> entrar, sair e voltar no mesmo mês?

---

### 3.4 — Colaborador: abrir um pedido

**Quando:** sempre que precisa de férias, folga, ajuste, troca.
**Onde:** menu **Minhas solicitações**.

Os tipos de pedido e o prazo de resposta de cada um:

| Pedido | Prazo | Muda a escala? |
| --- | --- | --- |
| Atestado médico | 24 horas | Sim |
| Justificativa de atraso | 24 horas | Não |
| Pausas | 24 horas | Não |
| Saída antecipada | 24 horas | Não |
| Ajuste de ponto | 48 horas | Não |
| Folgas | 48 horas | Sim |
| Troca de horário | 48 horas | Sim |
| Banco de horas | 72 horas | Não |
| Troca de unidade | 72 horas | Sim |
| Férias | 120 horas (5 dias) | Sim |
| Licenças | 120 horas (5 dias) | Sim |

Os que "mudam a escala" alteram os dias da pessoa quando aprovados. Os demais
são **registro formal** — ficam na ficha, mas não mexem em dia nenhum.

**Troca de horário** é o único que exige um **parceiro**: a outra pessoa
precisa aceitar antes de o pedido seguir.

**Férias** seguem as combinações do RH: 30 dias; 20 + 10 de abono; 20; 15;
15 + 5 de abono; 10 + 20; 15 + 5 de abono + 10; 10 + 15 + 5. Quando são várias
parcelas, o sistema cria a primeira e as outras viram pedidos próprios — cada
uma precisa caber na escala do mês dela.

> **(P-09)** Esses onze tipos cobrem tudo? Falta algum pedido que hoje é feito
> por e-mail, WhatsApp ou papel?

> **(P-10)** Os prazos (24 h a 120 h) foram acordados com alguém? Alguém é
> cobrado por eles hoje?

---

### 3.5 — Planejamento: a triagem dos pedidos

**Quando:** diariamente.
**Onde:** menu **Solicitações**.

Todo pedido passa pela triagem antes de chegar ao gestor. Na triagem há cinco
saídas:

| Saída | O que significa |
| --- | --- |
| **Encaminhar ao gestor** | O caminho normal. O gestor decide. |
| **Aprovar direto** | Casos que não precisam do gestor. |
| **Lista de espera** | Não cabe agora; entra numa fila com posição. |
| **Tratativa futura** | Fica estacionado. Alguém olhou e decidiu que não é agora. |
| **Recusar** | Fim do pedido. **Exige motivo escrito.** |

O gestor, por sua vez, pode **aprovar**, **recusar** (com motivo) ou mandar
para a **lista de espera**.

Quando o gestor aprova um pedido que muda a escala, ele vai para **"A
implantar"** — a decisão está tomada, mas alguém ainda precisa mexer na
escala. Só depois disso ele vira **Aprovada**.

> **(P-11)** A triagem antes do gestor existe hoje na prática, ou o pedido vai
> direto para quem decide?

> **(P-12)** A **lista de espera** é usada? Como vocês decidem quem sai dela
> primeiro — ordem de chegada, ou outro critério?

> **(P-13)** Toda recusa exige motivo escrito. Está certo, ou atrapalha?

---

### 3.6 — Gestor: aprovar

**Onde:** menu **Aprovações**.

O gestor vê os pedidos das equipes que gerencia e das pessoas que o têm como
gestor direto. Não vê os de outras equipes.

**Pedidos de saúde (atestado) têm o motivo escondido** de quem não é o
Planejamento ou o gestor direto, por causa da LGPD.

> **(P-14)** Essa restrição está correta? O gestor direto deve mesmo ver o
> motivo do atestado?

---

### 3.7 — Gestor e Planejamento: registrar o que aconteceu

**Quando:** depois do fato.
**Onde:** menu **Calendário**, clicando no dia.

Oito tipos de ocorrência:

| Tipo | O que o sistema pergunta |
| --- | --- |
| Atraso | quantos minutos |
| Pausa excedida | quantos minutos |
| Falta justificada | quantos dias |
| Falta injustificada | quantos dias |
| Saída antecipada | a hora em que saiu |
| Troca realizada | com quem |
| Ausência de marcação | só uma observação |
| Observação | só o texto |

Na **saída antecipada**, o sistema calcula sozinho quantos minutos faltaram,
comparando com o horário da pessoa. Ninguém digita o número.

Ocorrência **só pode ser lançada em escala publicada** — em rascunho o dia
ainda é hipótese.

> **(P-15)** Esses oito tipos cobrem o que vocês registram hoje? Esses dados
> vão para algum lugar depois (folha, RH, indicador)?

---

### 3.8 — Planejamento: cadastrar gente

**Onde:** menu **Usuários** e menu **Colaboradores**.

**Aqui está a parte que mais confunde hoje, e é o que queremos mudar.**

Existem **dois registros diferentes** para a mesma pessoa:

- **O colaborador** — é quem aparece na escala. Tem equipe, cargo, horário,
  unidade base, regra de home office.
- **O usuário** — é quem entra no sistema com e-mail e senha.

Uma pessoa pode ter os dois, ou só um:

| Situação | Acontece quando |
| --- | --- |
| Só colaborador | Veio por planilha, ainda não tem login. Aparece na escala, não entra no sistema. |
| Só usuário | Alguém do Planejamento que não é escalado. |
| Os dois, ligados | O caso normal. |

Criar um usuário com perfil Colaborador cria a ficha de escala junto — ou liga
a uma ficha que já existe.

> **(P-16) Esta é a pergunta mais importante do documento.** No sistema novo,
> colaborador e usuário devem ser **uma coisa só**? Em que situação real
> vocês precisam de uma pessoa na escala **sem** acesso ao sistema — e de
> alguém com acesso que **não** entra em escala?

Também existe a **importação por planilha**, para cadastrar muita gente de
uma vez. Ela funciona em dois passos: primeiro mostra o que vai acontecer,
linha por linha; depois grava. A matrícula é o que identifica a pessoa — quem
já existe é atualizado, não duplicado.

> **(P-17)** De onde vem essa planilha hoje? É exportada de outro sistema?

---

### 3.9 — Planejamento: configurar a operação

**Onde:** menu **Parâmetros**, com seis abas.

| Aba | O que se configura |
| --- | --- |
| **Unidades e capacidade** | Quantas pessoas cabem em cada unidade, e quantos lugares são reservados. Dá para abrir exceção num dia da semana ou numa data. |
| **Equipes** | Nome, turno e gestor. Dá para marcar uma equipe como **fora da escala**. |
| **Cargos** | A lista de cargos da área. |
| **Feriados** | Os feriados do ano. Dá para trazer os nacionais de uma vez. |
| **Regras do motor** | A tolerância da distribuição e a cobertura mínima do dia. |
| **Auditoria e LGPD** | O registro de tudo que foi feito no sistema, e por quem. |

> **(P-18)** A **capacidade reservada** de cada unidade — quantos lugares são
> guardados e para quê? Isso muda ao longo do ano?

> **(P-19)** A **cobertura mínima** hoje só é cobrada das unidades principais.
> O que é uma unidade "principal" nunca foi definido por escrito.

---

## Parte 4 — O que o sistema decide sozinho

Esta é a parte que vale mais atenção, porque é onde o sistema faz escolhas **no
lugar de vocês**. As regras valem nesta ordem — as de cima nunca cedem.

| Ordem | Regra | O que acontece |
| --- | --- | --- |
| 1 | **Ajuste manual** | O que foi travado à mão fica como está. |
| 2 | **Férias** | Bloqueio total. Nada reabre o dia. |
| 3 | **Ausências** | Folga, licença, atestado e afastamento bloqueiam o dia — inclusive quando começaram no mês anterior. |
| 4 | **Regime** | Plantão 12x36 alterna dias pares e ímpares. 5x2 trabalha de segunda a sexta e folga em feriado. |
| 5 | **Home office fixo** | Os dias marcados saem da distribuição por unidade. |
| 6 | **Unidade fixa** | Ex.: toda terça na Paulista. Ocupa lugar e sai do rateio. |
| 7 | **Capacidade da unidade** | Nunca passa do número de lugares. **Quem não couber vira Trabalho Externo**, e o sistema registra um conflito. |
| 8 | **Cota por equipe** | Teto de pessoas de cada equipe por unidade. Quando as cotas somam a capacidade, o teto vira **garantia**: a vaga de uma equipe não é tomada por outra. |
| 9 | **Cota de home office** | A quantidade de dias é rígida; qual dia é flexível. Dias proibidos nunca são usados. |
| 10 | **Preferência de home office** | Quem marcou sexta vai na sexta. Entre dois dias preferidos, ganha o menos cheio. |
| 11 | **Distribuição percentual** | Reparte os dias presenciais entre as unidades conforme as porcentagens. |
| 12 | **Balanceamento** | Evita concentrar a mesma equipe numa unidade só. |

### Os desempates

Quando duas pessoas disputam a mesma coisa:

- **Home office:** analista tem prioridade sobre técnico.
- **Lugar presencial:** técnico tem prioridade sobre analista — é quem precisa
  estar perto do equipamento.

Isso é decidido pelo **começo do nome do cargo**. "Técnico III" conta como
técnico; "Analista Sr" conta como analista. Um cargo chamado "Líder",
"Especialista" ou "Aprendiz" **não tem prioridade nenhuma**, nem para um lado
nem para o outro.

> **(P-20)** Essa prioridade — analista em casa, técnico presencial — veio da
> operação de vocês ou foi suposição de quem construiu? Vale para todas as
> equipes?

> **(P-21)** Cargos como **Líder**, **Especialista** e **Aprendiz** ficam sem
> prioridade. Deveriam ter alguma?

> **(P-22)** Quando alguém **não cabe** na unidade, o sistema o coloca em
> **Trabalho Externo**. É o destino certo? Ou era melhor ele ficar sem
> alocação e aparecer como um problema a resolver?

> **(P-23)** Uma equipe com mais de **quatro pessoas** na mesma unidade aciona
> o balanceamento. Esse número veio de algum lugar?

---

## Parte 5 — O que o sistema não deixa fazer

Nenhuma dessas coisas é possível hoje, nem com insistência:

- Gerar a escala com pendência no plano de alguém
- Publicar sem ter gerado
- Voltar uma escala publicada para rascunho
- Alterar qualquer coisa num mês encerrado
- Lançar ocorrência em escala que ainda é rascunho
- Dois pedidos de ausência da mesma pessoa cobrindo o mesmo dia
- Distribuição entre unidades que não soma 100%
- O mesmo dia da semana como home office fixo **e** unidade fixa
- Home office para quem não é elegível
- Alocar mais gente numa unidade do que ela comporta
- Remover equipe que ainda tem gente
- Remover unidade que é base de alguém ou tem alocação
- Remover cargo em uso
- Matrícula repetida
- Desligar alguém sem data de desligamento
- Trocar o próprio perfil ou bloquear o próprio acesso
- Pedir troca de horário consigo mesmo

> **(P-24)** Alguma dessas travas atrapalha o trabalho de vocês? Qual?

> **(P-25)** **Mês encerrado não volta atrás.** E quando o RH precisa corrigir
> alguma coisa depois do fechamento — como é feito hoje?

---

## Parte 6 — O que o sistema **não** faz

Nada disto existe hoje. Se faz falta, é agora que entra no projeto:

- **Relatórios.** Há indicadores de ocupação e aderência na tela, mas nenhum
  relatório que se exporte ou se mande para alguém.
- **Integração com folha ou ponto.** Nada sai nem entra automaticamente.
- **E-mail ou mensagem.** Tudo acontece dentro do sistema; quem não entrar não
  fica sabendo de nada.
- **Aplicativo de celular.** O sistema abre no navegador do celular, mas não é
  um aplicativo.
- **Histórico de quanto tempo cada pessoa ficou em cada unidade** ao longo do
  ano.

> **(P-26)** Dessas cinco, quais fazem falta de verdade? Qual é a mais
> urgente?

> **(P-27)** Hoje, que informação vocês precisam tirar do sistema e acabam
> montando à mão numa planilha?

---

## Em resumo: as três perguntas que mais mudam o projeto

Se não der tempo de responder tudo, responda estas:

1. **(P-16)** Colaborador e usuário devem ser a mesma coisa?
2. **(P-20)** A prioridade analista/técnico está certa?
3. **(P-26)** Qual das cinco coisas que faltam é a mais urgente?

---

## Para preencher

| | |
| --- | --- |
| Área | |
| Quem revisou | |
| Data | |
| Perguntas respondidas | |
| O que está errado no documento | |
| O que falta no sistema | |
