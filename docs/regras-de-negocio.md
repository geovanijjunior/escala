# Regras de negócio da Jornada

**Levantamento para validação — v1, dezembro de 2026**

Este documento descreve **o que o sistema faz hoje**, regra por regra. Ele foi
extraído do código, do banco e das validações em funcionamento, não de memória
nem de documentação antiga.

Serve a uma coisa: a área responsável ler, e dizer de cada regra se ela está
**certa**, **errada** ou **nunca foi decidida**. Só depois disso as telas vão
para o Figma, e só depois das telas validadas o sistema é reconstruído.

---

## Como usar

Cada regra tem um código (`CAD-04`, `MOT-07`). Ao revisar, marque:

| Marca | Significa |
| --- | --- |
| ✅ | Está certa. Mantém. |
| ✏️ | Está errada ou incompleta. **Diga qual é a regra certa.** |
| ❓ | Nunca foi decidida — alguém escolheu isso no caminho. Precisa de decisão. |
| 🗑️ | Não serve para nada. Pode sair do sistema novo. |

No fim há uma seção **"Decisões que ninguém tomou"**: regras que estão no
sistema porque alguém precisou escolher alguma coisa para seguir, e não porque
a operação pediu. São as primeiras que valem discutir.

> **Uma observação sobre o que este documento não é.** Ele não descreve telas,
> nem fluxos de navegação, nem o que é bonito ou confuso. Descreve regra — o
> que o sistema aceita, recusa, calcula e decide. A parte de telas vem depois,
> no Figma, e vai poder ser desenhada de outro jeito sem mudar nada daqui.

---

## 1. Papéis e permissões

O papel é a **única** dimensão de permissão do sistema. Não há permissão por
tela, por botão nem por grupo.

| Código | Regra |
| --- | --- |
| `PAP-01` | Existem cinco papéis: **Administrador Geral**, **Administrador da Área**, **Planejamento**, **Gestor** e **Colaborador**. |
| `PAP-02` | O **Administrador Geral** não pertence a nenhuma área. Ele cria áreas e nomeia o Administrador de cada uma. Não vê escala de ninguém. |
| `PAP-03` | O **Administrador da Área** cuida de cadastro. Não opera escala — as telas de calendário, geração e plano ficam fora do alcance dele. |
| `PAP-04` | O **Planejamento** configura, gera e publica a escala, e faz a triagem das solicitações. É o papel operacional central. |
| `PAP-05` | O **Gestor** acompanha e aprova apenas as equipes que gerencia, mais as pessoas que o têm como gestor direto. |
| `PAP-06` | O **Colaborador** consulta a própria escala, vê os colegas **ativos** da própria equipe, e abre solicitações. |
| `PAP-07` | Ninguém altera o próprio papel. Rebaixar a si mesmo poderia deixar a área sem quem a configure. |
| `PAP-08` | Ninguém bloqueia o próprio acesso. |
| `PAP-09` | Só o Administrador Geral bloqueia ou rebaixa um Administrador de Área. O Planejamento não alcança quem responde pela área. |
| `PAP-10` | A permissão vale **no banco**, não só na tela: um gestor não consegue ler dados de outra equipe nem chamando a API diretamente. |
| `PAP-11` | Bloquear um acesso derruba as sessões abertas da pessoa, não só impede o próximo login. |

**Quem pode cadastrar:** Planejamento e Administrador da Área.
**Quem pode aprovar solicitação:** Planejamento e Gestor.
**Quem pode gerar escala:** só Planejamento.

---

## 2. Cadastros

### 2.1 Colaborador

| Código | Regra |
| --- | --- |
| `CAD-01` | **Matrícula é a identidade da pessoa.** Não pode repetir dentro da área, e é por ela que a importação decide entre criar e atualizar. |
| `CAD-02` | Nome e matrícula são obrigatórios. E-mail é opcional, mas se informado precisa ter formato válido. |
| `CAD-03` | O **cargo** sai de uma lista que a própria área mantém. Texto livre não é aceito — é o que evita "Analista PL", "analista pl" e "Analista Pleno" convivendo na mesma base. |
| `CAD-04` | **CPF** é opcional. Informado, os dígitos verificadores são conferidos — não basta ter onze números. Guardado só com dígitos, sem máscara. |
| `CAD-05` | **Telefone** é opcional. Informado, precisa ter 10 ou 11 dígitos com DDD. |
| `CAD-06` | **Data de nascimento** é opcional, e precisa estar no passado. |
| `CAD-07` | **Admissão** é opcional. Em branco, o sistema assume hoje. |
| `CAD-08` | **Entrada e saída** definem a jornada. Saída igual à entrada é recusada; saída **antes** da entrada é aceita — é o turno que vira o dia. |
| `CAD-09` | O **regime** é da pessoa (5x2 ou 12x36), não da equipe. Plantonista e administrativo convivem na mesma equipe. |
| `CAD-10` | O **turno** (Diurno, Vespertino, Noturno) é **classificação**, não regra: o motor não o lê. Quem define a jornada é entrada e saída. |
| `CAD-11` | **Sexta reduzida** só existe para 5x2. Plantão de doze horas não tem sexta mais curta. |
| `CAD-12` | Inativar exige **motivo**: Desligamento, Afastamento INSS, Licença sem vencimento, Licença maternidade/paternidade, Transferência, Cedido, Outro. |
| `CAD-13` | Só "Desligamento" leva ao status *desligado* e exige data de desligamento. Os demais levam a *afastado*. |
| `CAD-14` | O desligamento não pode ser anterior à admissão. |
| `CAD-15` | **O gestor escolhido precisa ter o papel de Gestor.** Exceção: quem já está atribuído continua válido mesmo que tenha perdido o papel. |
| `CAD-16` | Gestor em branco significa **herdar o gestor da equipe**. |

### 2.2 Equipe, unidade, cargo e posto

| Código | Regra |
| --- | --- |
| `CAD-17` | Equipe tem nome, turno e gestor. O **código** é gerado pelo banco, não digitado. |
| `CAD-18` | Equipe pode ficar **fora da escala**: ninguém dela é alocado, ninguém ocupa posição em unidade, e ela não gera pendência de plano. |
| `CAD-19` | Unidade tem capacidade **total** e **reservadas**. O que o motor usa é a diferença: as *posições operacionais*. |
| `CAD-20` | Reservadas nunca podem exceder o total. |
| `CAD-21` | A capacidade pode ter **exceções** por dia da semana ou por data específica — uma coisa ou outra, nunca as duas na mesma linha. |
| `CAD-22` | **Posto** é posição interna de uma unidade, com número de vagas (mínimo 1). Quem ocupa um posto ocupa lugar também na unidade que o contém. |
| `CAD-23` | **Não se remove uma equipe** que ainda tem colaboradores, nem uma que é destino de comunicado. |
| `CAD-24` | **Não se remove uma unidade** que é base de alguém, que tem alocações, ou que é destino de solicitação pendente. |
| `CAD-25` | **Não se remove um cargo** que está em uso numa ficha. |
| `CAD-26` | Toda área nova nasce com uma lista de cargos e os feriados nacionais do ano. |

### 2.3 Usuário do sistema

| Código | Regra |
| --- | --- |
| `CAD-27` | **Colaborador e usuário são registros diferentes.** Colaborador é quem aparece na escala; usuário é quem entra no sistema. Um pode existir sem o outro. |
| `CAD-28` | Criar um usuário com papel Colaborador cria a ficha de escala no mesmo passo — ou liga a uma ficha já existente, que é o caminho de quem veio por planilha. |
| `CAD-29` | Um login não pode ser ligado a uma ficha que já tem usuário. |
| `CAD-30` | A senha de primeiro acesso é gerada pelo sistema, nunca digitada, e mostrada **uma única vez**. |
| `CAD-31` | **Hoje a troca de senha no primeiro acesso NÃO é forçada.** O campo é gravado e nada o lê. → ver *Decisões que ninguém tomou*. |

---

## 3. O plano do mês

O plano é o que a pessoa combinou para **aquele mês**. Sem ele, o motor não
tem o que aplicar.

| Código | Regra |
| --- | --- |
| `PLA-01` | Cada colaborador ativo precisa de um plano no mês. Faltando, é **pendência** e a geração é bloqueada. |
| `PLA-02` | A **distribuição entre unidades** precisa somar exatamente 100%. |
| `PLA-03` | A distribuição só aceita degraus de **0, 25, 50, 75 ou 100%** — sem digitação livre. |
| `PLA-04` | Quem é 12x36 precisa do **ciclo** do mês (par ou ímpar). Sem isso, a geração é bloqueada. |
| `PLA-05` | O ciclo é do **mês**, não da pessoa: plano salvo neste mês vale como está; plano herdado tem a paridade virada desde o mês em que foi decidido. |
| `PLA-06` | **Home office fixo** exige ao menos um dia da semana escolhido. |
| `PLA-07` | **Cota de home office** exige ao menos 1 dia por semana. |
| `PLA-08` | O mesmo dia da semana não pode ser home office fixo **e** unidade fixa. |
| `PLA-09` | Não se configura home office para quem não é elegível na ficha. |
| `PLA-10` | Unidade fixa apontando para unidade desativada ou inexistente é pendência. |
| `PLA-11` | Duas ausências do mesmo colaborador **não podem se sobrepor**. |
| `PLA-12` | O plano pode ser **herdado** do mês anterior, e a tela mostra de qual mês veio. |
| `PLA-13` | O plano **não** pede o ciclo do 12x36 no cadastro da pessoa — quem manda é o plano do mês. |

> **Importante:** as férias **não** são lançadas à mão no plano. Elas chegam
> pela solicitação aprovada. Isso foi mudado deliberadamente.

---

## 4. A geração da escala

O motor recebe o retrato completo do mês e devolve as alocações. É uma função
determinística: as mesmas entradas produzem sempre a mesma escala.

### 4.1 Precedência — a ordem importa

As regras de 1 a 9 são **rígidas** (nunca cedem). As de 10 a 12 são
**flexíveis** (orientam a escolha, mas cedem às rígidas).

| # | Regra | O que faz |
| --- | --- | --- |
| `MOT-01` | **Travas manuais** | Ajuste travado no calendário é decisão já tomada. Vem antes de tudo e conta na ocupação da unidade. |
| `MOT-02` | **Férias** | Bloqueio absoluto. Nenhuma outra regra reabre o dia. |
| `MOT-03` | **Ausências** | Folga, licença, atestado e afastamento bloqueiam o dia, mesmo iniciados em outro mês. |
| `MOT-04` | **Regime** | 12x36 alterna pares/ímpares a partir do ciclo do mês. 5x2 trabalha de segunda a sexta e folga em feriado. |
| `MOT-05` | **Home office fixo** | Dias marcados não entram na distribuição por unidade. |
| `MOT-06` | **Unidade fixa por dia da semana** | Ex.: toda terça na Paulista. Ocupa posição e sai do rateio livre. |
| `MOT-07` | **Capacidade da unidade** | Nunca aloca acima das posições operacionais. Quem não couber vira **Trabalho Externo**, com conflito registrado. |
| `MOT-08` | **Cota por equipe** | Teto de pessoas de cada equipe por unidade, opcionalmente por dia da semana. Quando as cotas somam a capacidade livre, o teto vira **garantia**. |
| `MOT-09` | **Cota semanal de home office** | A quantidade é rígida; o dia é flexível. Dias proibidos nunca são usados. |
| `MOT-10` | **Preferência de home office** | Quem marcou sexta vai na sexta. O espalhamento age dentro do que foi marcado. |
| `MOT-11` | **Distribuição percentual** | Reparte os dias presenciais pelo método do maior resto, dentro da tolerância configurada. |
| `MOT-12` | **Balanceamento e cobertura** | Evita concentrar a mesma equipe numa unidade e avisa quando a cobertura mínima do dia não é atingida. |

### 4.2 Desempates e detalhes

| Código | Regra |
| --- | --- |
| `MOT-13` | Na disputa por **home office**, analista tem prioridade sobre técnico. |
| `MOT-14` | Na disputa por **posição presencial**, técnico tem prioridade sobre analista — é quem precisa estar perto do equipamento. |
| `MOT-15` | A família do cargo sai do **prefixo** do nome ("Técnico…", "Analista…"). Qualquer outro cargo não tem prioridade nem penalidade. |
| `MOT-16` | A **cota semanal de home office é rateada** pelo tamanho da semana. Semana com 1 dia útil não exige 2 dias de casa. |
| `MOT-17` | Uma equipe com mais de **4 pessoas** concentradas numa unidade aciona o desempate por balanceamento. |
| `MOT-18` | A **cobertura mínima** só é cobrada das unidades principais. |
| `MOT-19` | Quem está fora da **janela de participação** (entrou depois, saiu antes) não tem linha nenhuma no dia — nem folga, nem ausência. |
| `MOT-20` | A janela vence a trava manual: uma trava antiga não materializa quem ainda não começou. |

### 4.3 Geração parcial

| Código | Regra |
| --- | --- |
| `MOT-21` | A geração pode ser recortada por **equipe** e por **janela de datas**. O que fica fora do recorte é congelado a partir da geração vigente. |
| `MOT-22` | Cada geração cria uma **versão nova**. Só uma é a vigente por mês. |
| `MOT-23` | Ao gerar de novo, a caixa de saída de avisos da versão anterior é **descartada** — ela descreve movimentos sobre uma escala que deixou de existir. |

---

## 5. Ciclo de vida da escala

| Código | Regra |
| --- | --- |
| `ESC-01` | Três estados: **Rascunho → Publicada → Encerrada**. Só avança; não há volta. |
| `ESC-02` | **Rascunho é invisível para o colaborador.** Rascunho é hipótese, e hipótese vazando gera combinação de troca sobre uma escala que ainda vai mudar. |
| `ESC-03` | O **Planejamento** edita em rascunho e em publicada. O **Gestor** só edita depois de publicada. |
| `ESC-04` | **Mês encerrado não aceita mais nada** — nem ajuste, nem ocorrência, nem solicitação nova. |
| `ESC-05` | Mover alguém numa escala **publicada** gera um aviso na *caixa de saída*, que só é comunicado à equipe quando alguém confirma. Uma reorganização de dez linhas manda um aviso, não dez. |
| `ESC-06` | A caixa de saída guarda **uma linha por pessoa e dia**: mover três vezes no mesmo dia é uma alteração, não três. |
| `ESC-07` | Descartar os avisos **não desfaz** a alteração — o que sai é a comunicação. |
| `ESC-08` | Todo ajuste manual **trava** o dia automaticamente, para sobreviver à próxima geração. |
| `ESC-09` | **Ocorrência só se lança em escala publicada.** Em rascunho o dia ainda é hipótese. |

### 5.1 Entrada e saída no meio do mês

| Código | Regra |
| --- | --- |
| `ESC-10` | A **data de entrada na escala** é diferente da admissão. Quem é admitido no dia 10 pode começar a escalar na semana seguinte. |
| `ESC-11` | Incluir alguém numa escala publicada **não altera nenhum dia de quem já está escalado**. Se alterasse, a inclusão é cancelada inteira. |
| `ESC-12` | A inclusão aplica as **regras da pessoa** (home office, distribuição, unidade fixa, cota), não dias escolhidos à mão. |
| `ESC-13` | A inclusão **não cria versão nova** e **não devolve o mês a rascunho**. |
| `ESC-14` | Sem plano do mês, a pessoa não pode ser incluída — não há regra de distribuição para aplicar. |
| `ESC-15` | Encerrar alguém no meio do mês **preserva os dias já trabalhados** e libera os seguintes. |

---

## 6. Solicitações

### 6.1 Os tipos e os prazos

| Tipo | Prazo de resposta | Mexe na escala? |
| --- | --- | --- |
| Atestado médico | 24 h | **Sim** |
| Justificativa de Atraso | 24 h | Não |
| Pausas | 24 h | Não |
| Saída Antecipada | 24 h | Não |
| Ajuste de Ponto | 48 h | Não |
| Folgas | 48 h | **Sim** |
| Troca de Horário | 48 h | **Sim** |
| Banco de Horas | 72 h | Não |
| Troca de Unidade | 72 h | **Sim** |
| Férias | 120 h | **Sim** |
| Licenças | 120 h | **Sim** |

| Código | Regra |
| --- | --- |
| `SOL-01` | Férias, Folgas, Licenças e Atestado cobrem **um período**; os demais, um dia só. |
| `SOL-02` | Os tipos que "mexem na escala" travam dias, movem alocação ou gravam ausência quando aprovados. Os demais valem como **registro formal**. |
| `SOL-03` | **Troca de horário exige um parceiro**, e o parceiro não pode ser a própria pessoa. |
| `SOL-04` | Pedido com parceiro nasce em *Aguarda parceiro*; sem parceiro, vai direto para *Em triagem*. |
| `SOL-05` | O Planejamento pode **abrir pedido em nome de alguém** — é como o atestado entregue no papel entra no sistema. |

### 6.2 O fluxo

```
                    ┌─ recusa do parceiro ─────────────► RECUSADA
AGUARDA PARCEIRO ───┤
                    └─ aceite ──┐
                                ▼
                          EM TRIAGEM ──┬── encaminhar ──► COM O GESTOR ──┬── aprovar ──► A IMPLANTAR ──► APROVADA
                                       │                                 ├── recusar ──► RECUSADA
                                       ├── lista de espera ──► FILA      └── fila ─────► FILA
                                       ├── tratativa futura ─► TRATATIVA
                                       ├── aprovar direto ───► APROVADA
                                       └── recusar ──────────► RECUSADA
```

| Código | Regra |
| --- | --- |
| `SOL-06` | **Toda recusa exige motivo.** Aprovação, não. |
| `SOL-07` | A **lista de espera** vale para qualquer tipo. Quem decide se faz sentido é quem tria, não uma tabela. |
| `SOL-08` | A fila tem **posição**, e ao sair alguém dela as posições são recalculadas. |
| `SOL-09` | **Tratativa futura** é estacionado, não decidido: alguém já olhou e decidiu que não é agora. |
| `SOL-10` | **A implantar** é o estado entre a decisão do gestor e a mudança na escala. Conta como pedido **aberto** — é trabalho que falta. |
| `SOL-11` | Pedidos *abertos* são: aguarda parceiro, triagem, com o gestor, fila, tratativa e a implantar. |
| `SOL-12` | Motivos do grupo **Atestado** só aparecem para o Planejamento e o gestor direto (LGPD). |

### 6.3 Férias

| Código | Regra |
| --- | --- |
| `SOL-13` | As combinações aceitas são as do lançamento do RH: 30; 20+10 abono; 20; 15; 15+5 abono; 10+20; 15+5 abono+10; 10+15+5. |
| `SOL-14` | O sistema calcula o fim da **primeira parcela** a partir da data de início. As demais viram solicitações próprias — cada uma precisa caber na escala do mês dela. |

---

## 7. Ausências

| Código | Regra |
| --- | --- |
| `AUS-01` | Grupos: **Folga**, **Licença**, **Atestado**, **Outros**. |
| `AUS-02` | Folga: Aniversário, Banco de Horas, Profissional da Saúde, Compensação, Doação de Sangue. |
| `AUS-03` | Licença: Nojo (falecimento), Gala (casamento), Paternidade, Maternidade, Sem vencimento. |
| `AUS-04` | Atestado: Afastamento por doença (período inteiro, dias corridos); Consulta ou exame (do próprio colaborador, horas ou um dia); Acompanhamento de familiar (atestado no nome do dependente). |
| `AUS-05` | Outros: Convocação legal, Suspensão, Outros. |
| `AUS-06` | Ausência que **não é férias** exige grupo e motivo preenchidos. |
| `AUS-07` | Duração entre 1 e 365 dias. |
| `AUS-08` | Ausência iniciada em outro mês **continua bloqueando** os dias deste. |

---

## 8. Ocorrências

Registro do que **aconteceu**, contra uma escala publicada.

| Tipo | O que mais pede |
| --- | --- |
| Atraso | minutos |
| Pausa excedida | minutos |
| Falta justificada | quantos dias |
| Falta injustificada | quantos dias |
| Saída antecipada | a hora em que saiu |
| Troca realizada | com quem |
| Ausência de marcação | só o texto |
| Observação | só o texto |

| Código | Regra |
| --- | --- |
| `OCO-01` | Na **saída antecipada**, os minutos são calculados no servidor, contra a jornada da pessoa — não digitados. |
| `OCO-02` | Ocorrência não se lança em escala em rascunho nem em mês encerrado. |

---

## 9. Mural e notificações

| Código | Regra |
| --- | --- |
| `MUR-01` | Comunicado tem público: **colaboradores** ou **gestores**. |
| `MUR-02` | Comunicado pode ser dirigido a uma equipe, ou à área inteira. |
| `MUR-03` | Anexo é limitado a **20 MB**, e aos tipos PNG, JPEG, WebP, GIF e PDF. |
| `MUR-04` | A equipe é avisada de mudança **apenas em escala publicada** — e só quando alguém confirma o envio. |

---

## 10. Importação por planilha

| Código | Regra |
| --- | --- |
| `IMP-01` | Dois passos obrigatórios: **conferir** (mostra o que aconteceria) e depois **gravar**. |
| `IMP-02` | A conferência **não é autorização**: a gravação relê e revalida o arquivo do zero. |
| `IMP-03` | Linhas boas entram; linhas com erro ficam de fora, com o motivo. Não é tudo-ou-nada. |
| `IMP-04` | A **matrícula** decide: quem já existe é atualizado, não duplicado. Reimportar o mesmo arquivo é seguro. |
| `IMP-05` | A planilha **não** altera o status da pessoa — reimportar não ressuscita quem foi desligado. |
| `IMP-06` | A planilha **não** altera o vínculo com o usuário do sistema. |
| `IMP-07` | Obrigatórias: nome, matrícula, equipe, unidade base e admissão. |
| `IMP-08` | Limite de 1 MB por arquivo. |

---

## 11. O que o banco impede, sempre

Estas não são validações de tela — são do banco. Valem mesmo que alguém chame
a API diretamente.

- Reservadas ≤ total de capacidade
- Percentual de distribuição entre 0 e 100
- Ciclo só "IMPAR" ou "PAR"
- Turno só D, V ou N
- Regime só 5x2 ou 12x36
- Status do colaborador só ativo, afastado ou desligado
- Desligado **exige** data de desligamento
- Desligamento ≥ admissão
- Fim da janela de escala ≥ início
- CPF: vazio ou exatamente 11 dígitos
- Telefone: vazio ou 10–11 dígitos
- Competência sempre no dia 1º do mês
- Exceção de capacidade: dia da semana **ou** data, nunca os dois
- Parceiro de troca ≠ o próprio solicitante
- Troca de horário **exige** parceiro
- Alocação em unidade **exige** a unidade
- Ausência que não é férias exige grupo e motivo
- Vagas de posto ≥ 1
- Anexo ≤ 20 MB

---

## 12. Decisões que ninguém tomou

Estas regras existem porque **alguém precisou escolher algo para seguir**. São
as que mais valem discutir antes de reconstruir.

| Código | A pergunta |
| --- | --- |
| `D-01` | **Troca de senha no primeiro acesso não é forçada.** O campo é gravado e nada o lê. Deve passar a ser obrigatória, ou o SSO resolve isso e o campo some? |
| `D-02` | **Analista tem prioridade no home office, técnico no presencial.** Isso veio da operação ou foi suposição? Vale para todas as equipes? |
| `D-03` | **O prefixo do cargo define a prioridade.** Um cargo chamado "Líder" ou "Aprendiz" não tem prioridade nenhuma. É o certo? |
| `D-04` | **Quatro pessoas** é o limite de concentração de uma equipe numa unidade. De onde veio esse número? |
| `D-05` | **A distribuição só aceita 0/25/50/75/100%.** Falta algum degrau na prática (ex.: 20%, 60%)? |
| `D-06` | **Os prazos de resposta** (24 h a 120 h) são acordo com alguém, ou estimativa? Alguém é cobrado por eles? |
| `D-07` | **Mês encerrado não volta atrás.** E quando o RH precisa corrigir algo depois do fechamento? |
| `D-08` | **Rascunho é invisível para o colaborador.** O gestor vê. Está certo o gestor ver antes? |
| `D-09` | **A cobertura mínima só vale para unidades principais.** O que define "principal" nunca foi escrito. |
| `D-10` | **Quem não cabe na unidade vira Trabalho Externo.** É o destino certo, ou deveria ficar sem alocação e aparecer como falha? |
| `D-11` | **Turno não afeta a escala** — é só classificação. Deveria afetar? |
| `D-12` | **Desligar alguém o apaga do mês inteiro** na próxima geração, inclusive dos dias trabalhados. Foi mitigado com a data de saída, mas o comportamento antigo continua para quem só muda o status. |
| `D-13` | **A lista de usuários e a de colaboradores são separadas**, e essa é a principal reclamação de confusão. No sistema novo elas devem ser uma coisa só? |

---

## 13. O que falta levantar

Este documento cobre o que **está implementado**. Não cobre:

- **Relatórios e indicadores** — o sistema tem aderência e ocupação, mas nunca
  foi definido o que a operação precisa medir.
- **Integrações** — folha, ponto, RH. Hoje não existe nenhuma.
- **Retenção e LGPD** — por quanto tempo guardar ausência, atestado e log.
- **Notificação por e-mail** — hoje tudo acontece dentro do sistema.

---

## Registro da validação

| Campo | |
| --- | --- |
| Área responsável | |
| Quem validou | |
| Data | |
| Regras marcadas ✏️ | |
| Regras marcadas ❓ | |
| Regras marcadas 🗑️ | |
| Resultado | ☐ Aprovado ☐ Aprovado com ajustes ☐ Precisa de nova rodada |
