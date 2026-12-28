# Plano do MVP — App de finanças pessoais por conversa

**Nome do app (decidido pelo usuário no início da Etapa 1):** `sobra` —
usado no título, no `package.json` e como caminho padrão `/sobra/` quando
o repositório tiver esse nome (o workflow deriva o caminho do nome real
do repositório).

> Documento da **Etapa 0**. Ele descreve o que será construído antes de qualquer
> código existir. Ao aprová-lo, as etapas seguintes são executadas em sequência,
> sem pedir confirmação a cada uma. Só paro de novo se precisar mudar uma
> decisão do `PROMPT.md` ou fazer algo que exija autorização (por exemplo,
> publicar no GitHub).

## 1. O que é o app, em linguagem simples

Muita gente desiste de controlar os gastos porque os apps exigem preencher
formulários longos. Este app funciona de outro jeito: a pessoa **escreve como
falaria com alguém** — por exemplo, “gastei 32,50 no almoço ontem” — e o app
entende, mostra o que entendeu e guarda o registro.

Depois de registrar, a pessoa pode corrigir (**Editar**), voltar atrás
(**Desfazer**), perguntar coisas (“quanto gastei com transporte este mês?”),
criar metas (um limite de gasto ou juntar dinheiro para algo) e receber dicas
simples de economia do **Agente Financeiro**.

O app é um **PWA**: um site que pode ser instalado no celular como um
aplicativo comum, sem precisar de loja de aplicativos. Ele roda 100% no
navegador, **sem servidor, sem login e sem enviar nenhum dado para fora do
aparelho**. Tudo fica salvo no próprio navegador (no banco de dados chamado
**IndexedDB**), e a pessoa pode baixar um backup dos seus dados quando quiser.
O tom de toda a interface é educativo e acolhedor: o app nunca julga um gasto.

### Público

Pessoas iniciantes, que querem organizar as finanças de forma prática e sem
complicação. Por isso a interface é pensada primeiro para celular (360 px de
largura), usa frases curtas, botões grandes e exemplos visíveis.

### O que entra no MVP

1. Registrar despesas e receitas pelo chat, em linguagem natural.
2. Classificar cada transação numa categoria automaticamente — e aprender
   quando a pessoa corrige.
3. Criar e acompanhar dois tipos de meta: **limite de gasto** e
   **juntar dinheiro**.
4. Receber dicas do Agente Financeiro (só regras e cálculos em código, sem
   inteligência artificial generativa).
5. Ver relatórios simples do mês, com gráficos feitos em CSS/SVG e valores
   também em texto.
6. Fazer backup (exportar/importar em JSON e exportar em CSV), instalar o app
   e apagar todos os dados, se a pessoa quiser.

### O que fica de fora do MVP

Sem login, sem sincronização entre aparelhos, sem integração com banco,
sem leitura de recibos/fotos, sem comandos por voz, sem transações que se
repetem sozinhas (recorrentes), sem investimentos nem recomendações de
produtos financeiros. Nenhum dado sai do aparelho: sem analytics, anúncios,
rastreadores ou fontes/scripts de terceiros.

## 2. Decisões já tomadas

| Tema | Decisão |
|---|---|
| Base | React + TypeScript (modo estrito) + Vite |
| Dados no aparelho | IndexedDB, com a biblioteca Dexie |
| PWA (site instalável) | vite-plugin-pwa |
| Testes de regras | Vitest |
| Testes no navegador | Playwright |
| Publicação | GitHub Actions → GitHub Pages |
| Agente Financeiro | Somente regras e cálculos em código, sem IA generativa |
| Servidor | Nenhum: sem back-end, login ou chave de API |

Serão usadas as versões estáveis atuais de cada ferramenta no momento da
Etapa 1. Poucas dependências além dessas; se alguma extra for necessária,
ela será justificada antes de entrar.

*Nota da Etapa 1:* o TypeScript 7.1.2 (versão mais nova na época) é
incompatível com o `typescript-eslint` atual, que exige TypeScript
`<6.1.0`. Para manter tipos estritos **e** lint funcionando, foi fixado o
TypeScript `^5.9.3` (última linha estável compatível). O pacote `globals`
entrou como dependência de desenvolvimento só para a configuração do
ESLint. Dexie e vite-plugin-pwa serão adicionados nas etapas em que forem
usados (3 e 6), para não manter dependência sem uso.

*Nota da Etapa 3:* Dexie entrou como dependência de produção (banco
IndexedDB `financas-chat`) e `fake-indexeddb` só como dependência de
desenvolvimento, para testar o repositório no Vitest sem navegador.

## 3. Telas

A navegação usa endereço com `#` (por exemplo `#/extrato`), para que
recarregar a página nunca resulte em erro 404 no GitHub Pages. As telas são:
**Início (chat)**, **Extrato**, **Metas**, **Relatórios** e **Ajustes** —
com a tela de **Boas-vindas** aparecendo na primeira visita.

### 3.1 Boas-vindas (primeiro uso)

- Explicação curta do que o app faz, com 2 ou 3 exemplos de frases prontos
  para tocar (“gastei 32,50 no almoço ontem”, “recebi 2500 de salário”).
- Aviso simples: “seus dados ficam só neste navegador, não sincronizam entre
  aparelhos e podem ser perdidos se você limpar os dados do navegador”.
- Como instalar: botão de instalação onde o navegador oferece; no iPhone,
  explicação “Compartilhar → Adicionar à Tela de Início”. A recomendação é
  instalar **antes** de começar a registrar, para reduzir o risco de perder
  os dados.
- Botão para começar (vai ao chat).

### 3.2 Chat (tela inicial)

- Histórico da conversa com as mensagens da pessoa e do app.
- Campo para escrever a frase, com botão de enviar.
- Sugestões de frases (chips) para quem não sabe o que escrever.
- **Cartão de confirmação** logo após cada registro: “Entendi: despesa de
  R$ 32,50 em Alimentação, ontem (17/03)” com botões **Editar** e
  **Desfazer**. Com 30 segundos de uso, o cartão já ensina a corrigir.
- Perguntas do app quando falta informação (“quanto foi o mercado?”) e
  mensagens de dica do Agente Financeiro (no máximo uma por dia).
- Novas mensagens são anunciadas para leitores de tela.

### 3.3 Extrato

- Lista de transações agrupadas por data (da mais recente para a mais
  antiga), mostrando descrição, categoria, valor e tipo (despesa/receita/
  aporte).
- Busca por texto e filtros por período, tipo e categoria.
- Editar uma transação (valor, descrição, categoria, data, tipo) e excluir
  com confirmação. Ao corrigir a categoria, o app aprende a associação.
- Tap numa transação abre a edição; nada é apagado sem confirmar.

### 3.4 Metas

- Lista de metas com **barra de progresso** e os números em texto
  (ex.: “R$ 340 de R$ 500 — 68%”), além do prazo, quando houver.
- **Limite de gasto:** valor máximo por mês numa categoria. Avisa aos 80%
  e aos 100%.
- **Juntar dinheiro:** valor-alvo, prazo opcional e aportes. Aporte **não**
  conta como despesa nos relatórios.
- Criar, editar e excluir meta (com confirmação ao excluir). Ações
  acessíveis pelo chat também (“guardei 100 para a viagem”).

### 3.5 Relatórios

- Período: este mês, mês passado, últimos 3 meses ou personalizado.
- Cartões de resumo: receitas, despesas e saldo (receitas − despesas).
- Gastos por categoria (barras em CSS/SVG, sempre com valores em texto —
  nunca só cor) e evolução mês a mês.
- Filtro por categoria e um **resumo em texto** (“Em março você gastou
  R$ X, R$ Y a mais que em fevereiro…”).

### 3.6 Ajustes

- Categorias: ver a lista padrão e apagar associações aprendidas.
- Backup: exportar JSON, importar JSON (juntar ou substituir) e exportar
  CSV. Aviso quando houver registros novos e o último backup tiver mais de
  14 dias.
- Instalação do app (botão onde houver suporte; instruções no iPhone).
- Privacidade: o aviso do item 3.1, repetido aqui.
- **Apagar todos os dados**, com confirmação explícita em duas etapas.

## 4. Fluxos principais

**Registrar um gasto ou receita.** A pessoa escreve a frase → o app
interpreta tipo, valor, data, descrição e categoria → mostra o cartão de
confirmação com **Editar**/**Desfazer**. Se faltar algo (ex.: “gastei no
mercado”, sem valor), o app pergunta e a próxima resposta completa o
registro pendente. Se houver dois valores na mesma frase (“almoço 25 e uber
14”), o app pede um de cada vez e não registra nada ainda. Se não entender,
ele diz isso com sinceridade e mostra dois exemplos. Uma frase negada
(“não gastei 50 no bar”) não registra nada.

**Entender valores e datas.** Valores aceitos: `32,50`, `32.50`,
`R$ 1.200,00`, `1.200`, `80 reais`, `2 mil`, `1,5 mil`. Datas relativas:
hoje (padrão quando a frase não diz a data), ontem, anteontem, dias da
semana (“segunda” = a segunda-feira mais recente que já passou) e “dia N”
(se o dia ainda não chegou neste mês, vale o mês anterior). Toda data é
guardada como `AAAA-MM-DD` no fuso local — nunca com `toISOString()`, que
pode trocar o dia. A função de interpretação recebe a data de referência
como parâmetro, para os testes serem sempre iguais.

**Aprender com a correção da pessoa.** Se ela trocar a categoria de um
registro, a palavra usada na descrição (ex.: “pizza” → Alimentação) fica
memorizada e vale para os próximos registros. Sem correspondência, vale
“Outros” e o app oferece a troca no cartão de confirmação.

**Responder perguntas.** Pelo menos estas: total gasto no período, total
por categoria, saldo do mês e situação de uma meta (“como está a meta da
viagem?”). Pergunta respondida nunca vira transação.

**Aportes em meta.** “guardei 100 para a viagem” vira um aporte na meta
“viagem”. Se a meta não existir, o app oferece criá-la antes de registrar;
o aporte não entra nas despesas.

**Dicas do Agente Financeiro.** Cada dica mostra os números que a
motivaram e uma ação simples e opcional. Regras aprovadas no `PROMPT.md`:

1. Categoria subiu pelo menos 20% **e** R$ 30 em relação ao mesmo período
   do mês anterior.
2. Limite de uma meta atingiu 80% ou 100%.
3. Uma categoria (exceto Moradia) passa de 35% das despesas do mês, com
   pelo menos 5 despesas no mês.
4. Há 5 ou mais despesas de até R$ 20 nos últimos 7 dias (mostra a soma).
5. As despesas do mês superam as receitas registradas, havendo ao menos
   uma receita.

No máximo uma dica por dia no chat, sem repetir a mesma dica na mesma
semana. Sem dados suficientes, nenhuma dica é mostrada — nada é inventado.

**Backup e restauração.** Exportar gera um arquivo JSON com versão do
formato (e um CSV para planilhas, com células neutralizadas contra
fórmula). Importar valida o arquivo inteiro **antes** de tocar nos dados:
se for inválido, nada muda. Se for válido, a pessoa escolhe **juntar**
(mesclar com o que já existe) ou **substituir** (apagar o atual e ficar só
com o backup). IDs duplicados na mesclagem recebem IDs novos.

**Primeiro uso e instalação.** Na primeira visita, Boas-vindas → convite
para instalar → chat. O app pede ao navegador para tratar o armazenamento
como persistente (`navigator.storage.persist()`) e trata recusa ou falta
de suporte sem travar: o aviso sobre os dados continua visível em Ajustes.

**Falta de internet e atualização.** Depois da primeira visita, o app abre
e registra sem internet (o service worker guarda os arquivos). Quando
sair uma versão nova, um aviso “Atualizar agora” aparece — a página nunca
é recarregada no meio do uso.

## 5. Categorias padrão

- **Despesas:** Alimentação, Mercado, Transporte, Moradia, Saúde,
  Educação, Lazer, Assinaturas, Compras e Outros.
- **Receitas:** Salário, Renda extra e Outras receitas.

A classificação usa um dicionário de palavras (ex.: “uber”, “ônibus” →
Transporte), ignorando acentos e maiúsculas/minúsculas. Aportes em meta não
são despesa nem receita: são registrados à parte, ligados à meta.

## 6. Modelo de dados

Banco no navegador chamado `financas-chat`, em quatro tabelas (o prefixo
`financas-chat` também vai para chaves e caches, porque outros projetos do
mesmo usuário no GitHub Pages dividem a mesma origem).

### Transações

| Campo | Tipo | Observação |
|---|---|---|
| `id` | texto | gerado no aparelho |
| `tipo` | `despesa` · `receita` · `aporte` | |
| `valorCentavos` | inteiro | sempre em centavos (R$ 32,50 = 3250); nunca ponto flutuante |
| `categoria` | texto | uma das listas do item 5 |
| `descricao` | texto | como a pessoa escreveu (ajustada) |
| `data` | `AAAA-MM-DD` | fuso local |
| `metaId` | texto ou nulo | só em aportes |
| `criadaEm` / `atualizadaEm` | texto ISO | ordem e auditoria local |

Índices: `data`, `categoria`, `tipo`, `metaId`.

### Metas

| Campo | Tipo | Observação |
|---|---|---|
| `id` | texto | |
| `tipo` | `limite` · `juntar` | |
| `nome` | texto | ex.: “viagem”, “mercado do mês” |
| `categoria` | texto ou nulo | obrigatória no limite |
| `valorAlvoCentavos` | inteiro | limite mensal ou alvo total |
| `prazo` | `AAAA-MM-DD` ou nulo | só em “juntar dinheiro” |
| `criadaEm` | texto ISO | |

### Associações aprendidas

| Campo | Tipo | Observação |
|---|---|---|
| `palavra` | texto (chave) | normalizada, sem acento/caixa |
| `categoria` | texto | escolhida pela pessoa |

### Configurações e metadados (chave → valor)

Última dica mostrada e sua semana, data do último backup, sinal de que a
tela de Boas-vindas já foi vista. Mudanças na estrutura do banco terão
**migração** que preserva os registros existentes — nunca recriar o banco
do zero.

## 7. Recursos necessários

- **Computador com Node.js** (versão atual estável) para desenvolver,
  testar e compilar.
- **Repositório no GitHub** com GitHub Pages, para publicar. Aviso
  importante: a publicação depende de configuração **na conta do GitHub**
  (Settings → Pages → Source: GitHub Actions) — isso só será feito com a
  sua autorização, porque é uma mudança nas configurações da conta.
- **Ícones do PWA** (192 px e 512 px, incluindo máscara) em PNG gerados
  localmente — nenhum serviço externo.
- Nenhum servidor, banco na nuvem, chave de API ou conta de usuário.

### Publicação (GitHub Pages)

O app ficará em `https://USUARIO.github.io/REPOSITORIO/`, então o `base`
do Vite, o `start_url`, o `scope` e o service worker são configurados a
partir do nome do repositório — nunca fixos na raiz `/`. Um workflow do
GitHub Actions (`.github/workflows/`, disparado a cada push na `main`)
instala as dependências, verifica tipos, roda o lint, roda os testes e
compila; **se qualquer etapa falhar, nada é publicado**.

## 8. Acessibilidade (resumo)

Navegação completa por teclado, foco visível, rótulos em todos os botões e
campos, contraste adequado, alvos de toque de pelo menos 44 px e nenhuma
informação transmitida só por cor (valores sempre em texto). Mensagens
novas do chat são anunciadas por leitores de tela. O desenho começa em
360 px de largura e se adapta a telas maiores.

## 9. Riscos e como serão tratados

| Risco | Impacto para quem usa | Mitigação no plano |
|---|---|---|
| Limpar os dados do navegador apaga tudo | Perde histórico e metas | Aviso claro nas Boas-vindas e em Ajustes; pedido de armazenamento persistente; lembrete de backup após 14 dias com registros novos |
| iPhone não oferece instalação fácil | Risco maior de perda de dados | Instrução passo a passo e recomendação de instalar antes de registrar |
| A frase vem ambígua ou com dois gastos | Registro errado ou duplicado | Perguntar, pedir um de cada vez, cartão de confirmação com Editar/Desfazer, nunca inventar valor, data ou categoria |
| Classificação automática errada | Relatórios enganosos | Dicionário conservador + categoria “Outros” + aprendizado com a correção da pessoa |
| Aporte confundido com despesa | Saldo e relatórios errados | Tipo `aporte` separado, ligado à meta, excluído dos totais de despesa |
| Backup inválido ou corrompido | Perda ou mistura de dados | Validação completa antes de importar; nada muda se o arquivo for inválido; escolha explícita entre juntar e substituir |
| Endereço errado no GitHub Pages (falta o nome do repo) | App abre em branco ou 404 | `base` derivado do repositório/variável de ambiente; navegação por `#`; teste no navegador com o mesmo subcaminho |
| Cache antigo após atualização | Ver versão velha travada | Aviso “Atualizar agora”, sem recarregar no meio do uso |
| Dica sem base ou repetida | Vira ruído e a pessoa ignora | Regras com limiares claros, números exibidos, máximo 1 por dia e sem repetição na semana; silêncio quando não há dados |
| Vazamento de dados | Privacidade | Sem servidor, sem rede para terceiros, sem analytics; testes de navegador conferem requisições externas e erros de console |
| Escopo crescer no meio do caminho | Atraso e frustração | Fora-de-escopo explícito (item 1); cada etapa termina com critérios verificáveis (item 10) |

## 10. Etapas de construção e critérios de pronto

1. **Estrutura:** projeto Vite + React + TypeScript estrito, Vitest,
   Playwright, lint e workflow do GitHub Actions. Pronto quando tipos,
   lint, testes vazios e build passam, e o site sobe no subcaminho certo.
2. **Interpretação de frases e categorias:** a função pura de entender a
   frase (com data de referência injetável) e o dicionário de categorias.
   Pronto quando as frases obrigatórias da seção 10.1 passam.
3. **Banco, chat e extrato:** Dexie, cartões de confirmação, Editar/
   Desfazer, lista com busca, filtros, edição e exclusão.
4. **Metas, perguntas e dicas:** os dois tipos de meta, as perguntas do
   chat, os aportes e as 5 regras do Agente Financeiro com testes de
   limite.
5. **Relatórios, backup e ajustes:** períodos e gráficos, exportar/importar
   JSON (versão, validação, juntar/substituir), CSV seguro, lembrete de
   backup, apagar tudo.
6. **PWA, acessibilidade, testes no navegador e README:** instalação,
   offline, aviso de atualização, capturas das telas conferidas uma a uma
   e o README com o passo a passo de uso e publicação.

Ao fim de cada etapa, um commit local (sem `git push`, sem Release e sem
mudar configurações do GitHub sem autorização). Testes nunca são apagados,
pulados ou enfraquecidos para passar.

### 10.1 Esboço da validação técnica (Etapa 2 em diante)

Data de referência dos testes: **quarta-feira, 18/03/2026**. Além das 15
frases obrigatórias do `PROMPT.md` (valor, categoria e data esperados,
incluindo “dia 25” = 25/02, “segunda” = 16/03 e os casos de perguntar,
pedir um de cada vez e não registrar negação), serão criadas **pelo menos
mais 25 frases** com gírias, erros comuns e falta de acentos — com
resultado honesto: quantas passaram e quais falharam. Também serão
testados: soma em centavos, viradas de mês/ano, cada regra de dica (no
limite, acima e abaixo), metas, backup exportado e reimportado sem perdas,
arquivo inválido e migração do banco.

Na Etapa 6, o Playwright roda sobre a versão compilada, no mesmo
subcaminho do GitHub Pages, em tela de celular e de computador: primeiro
uso e registro, editar/desfazer/excluir, recarregar e conferir os dados,
criar meta e ver o progresso, totais do relatório batendo com o extrato,
exportar→apagar→importar, abrir e registrar sem internet e ausência de
requisições externas ou erros no console. O que não puder ser testado aqui
(ex.: instalação em celular real) entra numa lista de teste manual — e
**não** será marcado como testado.

## 11. Validação com usuários (esboço)

Objetivo: saber se iniciantes conseguem usar o app sozinhos, por uma
semana, sem ajuda. Convite para **5 a 8 pessoas** que ainda não controlam
os gastos de forma organizada. Como não há servidor nem rastreamento,
tudo é observado com consentimento, sem coletar dados financeiros: em
nenhum momento pedimos o backup nem os valores reais da pessoa — apenas
o que ela topou compartilhar durante a observação.

### Metas iniciais (serão ajustadas após o teste)

- Primeiro gasto registrado em **menos de 1 minuto**, sem ajuda.
- Pelo menos **8 em cada 10 frases** entendidas sem correção.
- **Maioria ainda registrando no 7º dia.**

### Roteiro de observação (sessão inicial, ~15 minutos)

1. Entregar o app já instalado/aberto, sem explicar nada além de
   “usa como quiser, pensando em voz alta”.
2. Pedir que registre um gasto real do dia. Cronometrar até o cartão
   “Entendi” aparecer e ser confirmado. Anotar hesitações, toques errados
   e pedidos de ajuda, sem interferir.
3. Pedir uma receita (“seu salário, por exemplo”) e uma correção (“mude a
   categoria deste gasto”) para ver Editar/Desfazer e o aprendizado.
4. Pedir que crie uma meta (“juntar R$ 300 para algo”) e que pergunte
   “quanto gastei com transporte este mês?”.
5. Mostrar as Boas-vindas de novo e perguntar: “onde você acha que seus
   dados ficam?”. Anotar se entendeu o aviso de privacidade e de backup.
6. Ao fim do dia 7: sessão curta de 10 minutos para ver se ainda registra,
   o que parou de usar e por quê.

Em cada sessão, o observador anota: tarefa, tempo, onde travou, frase
exata digitada, o que o app entendeu, se precisou corrigir e o que a
pessoa disse (“pensando em voz alta”). Nenhum valor é copiado para fora
do aparelho da pessoa.

### Questionário curto (fim da semana, ~5 minutos)

Escala de 1 a 5 (1 = discordo totalmente, 5 = concordo totalmente):

1. “Consegui registrar um gasto sem ajuda.”
2. “O app entendeu minhas frases do jeito que eu escrevo.”
3. “Entendi onde meus dados ficam guardados.”
4. “As dicas do Agente Financeiro foram úteis.” (+ “mostre uma que você
   lembre”)
5. “Continuaria usando se fosse meu app de verdade.”
6. Pergunta aberta: “O que mais te atrapalhou?” e “O que você sentiu
   falta?”.

### Como os resultados serão usados

Se as metas não forem atingidas, as metas iniciais serão revistas com
justificativa (por exemplo, se 6 em 10 frases forem entendidas, o próximo
ciclo investe no dicionário de categorias antes de qualquer função nova).
Os ajustes entram como backlog da próxima etapa — não como gambiarra no
código para passar no teste.

## 12. O que preciso da sua aprovação

Este plano está pronto para a Etapa 1 se você concordar com: as telas e
fluxos acima, o modelo de dados, o tratamento dos riscos e o desenho da
validação com usuários. Se preferir mudar nomes de categorias, o nome do
app, os limiares das dicas ou qualquer outro ponto, é só dizer — depois
da aprovação, sigo até o fim sem pedir confirmação a cada etapa, parando
apenas diante de uma mudança de decisão deste documento ou de algo que
exija autorização.
