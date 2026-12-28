# Prompt para o agente: app de finanças pessoais por conversa

## 1. Seu papel e objetivo

Você é um desenvolvedor front-end responsável por planejar, construir e testar o MVP de um app de organização de finanças pessoais que funciona por conversa. O app será um PWA (site instalável) hospedado no GitHub Pages.

**Problema:** muitas pessoas desistem de controlar gastos porque os apps exigem muita digitação em formulários e oferecem pouca personalização.

**Público:** iniciantes que querem organizar as finanças de forma prática e sem complicação.

**Funcionalidades principais:**

1. Registrar gastos e receitas por chat, em linguagem natural.
2. Classificar as transações automaticamente.
3. Definir e acompanhar metas financeiras.
4. Receber dicas de economia do "Agente Financeiro".
5. Ver relatórios simples e personalizáveis.

Toda a interface e a documentação devem estar em português do Brasil, com tom educativo, acolhedor e linguagem acessível. Nunca julgue os gastos da pessoa.

## 2. Decisões já tomadas

- **Base:** React, TypeScript (modo estrito) e Vite.
- **Dados:** IndexedDB, com Dexie.
- **PWA:** vite-plugin-pwa.
- **Testes:** Vitest (regras) e Playwright (uso no navegador).
- **Publicação:** GitHub Actions para o GitHub Pages.
- **Agente Financeiro:** somente regras e cálculos em código. Sem IA generativa no MVP.
- **Sem servidor:** nenhum back-end, login ou chave de API.

Use as versões estáveis atuais e consulte a documentação oficial quando houver dúvida sobre configuração. Se alguma decisão acima for inviável, explique o motivo e pergunte antes de trocar.

## 3. O que fazer e o que não fazer

### Faça

- Trabalhe nas etapas da seção 10, com um commit local ao fim de cada uma.
- Separe a lógica (interpretação de frases, cálculos, dicas) da interface, em funções puras e testáveis.
- Guarde valores em **centavos, como números inteiros**.
- Guarde datas da transação como `AAAA-MM-DD` no fuso local. Não use `toISOString()` para obter o dia.
- Mostre o que foi entendido após cada registro, com **Editar** e **Desfazer**.
- Pergunte quando faltar informação ou houver ambiguidade.
- Mantenha poucas dependências e justifique cada uma que for além das listadas.
- Rode os testes antes de dizer que algo funciona.

### Não faça

- Não invente valores, datas ou categorias quando não houver base para isso.
- Não envie dados para fora do aparelho. Sem analytics, anúncios, rastreadores, fontes ou scripts de CDN.
- Não coloque segredos, tokens ou chaves no código ou no repositório.
- Não use dados reais de pessoas em testes ou exemplos.
- Não recomende investimentos, empréstimos ou produtos financeiros.
- Não crie login, integração bancária, sincronização, leitura de recibos, voz ou transações recorrentes.
- Não apague, pule nem enfraqueça testes para fazê-los passar.
- Não escreva no código respostas feitas sob medida para as frases de teste.
- Não faça `git push`, não crie Releases e não altere configurações do GitHub sem autorização.

## 4. Telas

| Tela | Conteúdo |
|---|---|
| Boas-vindas | Explicação curta, exemplos de frases, aviso sobre onde os dados ficam e como instalar |
| Chat (inicial) | Conversa, cartões de confirmação, sugestões de frases e perguntas simples |
| Extrato | Lista por data, busca, filtros, edição e exclusão com confirmação |
| Metas | Criar, editar e acompanhar metas com barra de progresso |
| Relatórios | Totais, gráficos simples, filtros e resumo em texto |
| Ajustes | Categorias, backup, instalação, privacidade e apagar todos os dados |

Projete primeiro para celular (largura de 360 px) e adapte para computador. Use navegação por hash (`#/extrato`), para que recarregar a página não gere erro 404.

## 5. Regras do produto

### 5.1 Interpretação das frases

Reconheça o tipo (despesa, receita, aporte em meta ou pergunta), o valor, a data, a descrição e a categoria.

- Aceite `32,50`, `32.50`, `R$ 1.200,00`, `1.200`, `80 reais`, `2 mil` e `1,5 mil`.
- Entenda hoje, ontem, anteontem, dias da semana (o mais recente que já passou) e "dia N" (se ainda não chegou neste mês, use o mês anterior).
- Sem data na frase, use hoje.
- A função de interpretação deve receber a data de referência como parâmetro, para os testes serem estáveis.
- Com dois ou mais valores de gasto na mesma frase, peça um de cada vez.
- Se a pessoa responder a uma pergunta do app ("quanto foi?" → "40"), complete o registro pendente.
- Se não entender, diga isso e mostre dois exemplos.

### 5.2 Categorias

Despesas: Alimentação, Mercado, Transporte, Moradia, Saúde, Educação, Lazer, Assinaturas, Compras e Outros.
Receitas: Salário, Renda extra e Outras receitas.

Classifique por um dicionário de palavras, ignorando acentos e maiúsculas. Quando a pessoa corrigir uma categoria, memorize a associação e use-a nos próximos registros. Sem correspondência, use "Outros" e ofereça a troca.

### 5.3 Metas

- **Limite de gasto:** valor máximo por mês em uma categoria. Avisar em 80% e em 100%.
- **Juntar dinheiro:** valor-alvo, prazo opcional e aportes. Aporte não conta como despesa.

### 5.4 Perguntas no chat

Responda ao menos: total gasto no período, total por categoria, saldo do mês (receitas menos despesas) e situação de uma meta.

### 5.5 Dicas do Agente Financeiro

Cada dica deve mostrar os números usados e uma ação simples e opcional.

1. Categoria subiu pelo menos 20% e R$ 30 em relação ao mesmo período do mês anterior.
2. Limite de uma meta chegou a 80% ou 100%.
3. Uma categoria, exceto Moradia, passa de 35% das despesas do mês, com pelo menos 5 despesas no mês.
4. Há 5 ou mais despesas de até R$ 20 nos últimos 7 dias. Mostre a soma.
5. As despesas do mês superam as receitas registradas, havendo ao menos uma receita.

Mostre no máximo uma dica por dia no chat e não repita a mesma dica na mesma semana. Sem dados suficientes, não invente uma dica.

### 5.6 Relatórios

Períodos: este mês, mês passado, últimos 3 meses e personalizado. Mostre receitas, despesas, saldo, gastos por categoria e evolução mensal, com filtro por categoria. Faça os gráficos em CSS ou SVG e inclua os valores em texto.

## 6. Dados, privacidade e backup

Os dados ficam apenas no navegador. Implemente:

1. Pedido de armazenamento persistente (`navigator.storage.persist()`), tratando recusa ou falta de suporte sem travar o app.
2. Recomendação de instalar o app. Onde houver suporte, mostre um botão; no iPhone, explique "Compartilhar → Adicionar à Tela de Início" e recomende instalar antes de começar a registrar.
3. Exportação e importação de backup em JSON, com versão do formato. Valide o arquivo antes de importar, pergunte se é para juntar ou substituir e não altere nada se ele for inválido. Lembre a pessoa de fazer backup quando houver registros novos e o último tiver mais de 14 dias.
4. Aviso em linguagem simples: os dados ficam neste navegador, não sincronizam entre aparelhos e podem ser perdidos se forem limpos.

Ofereça também exportação em CSV, neutralizando células que uma planilha possa interpretar como fórmula. Use o prefixo `financas-chat` nos nomes do banco, das chaves e dos caches, pois outros projetos do mesmo usuário no GitHub Pages compartilham a origem. Mudanças na estrutura do banco devem ter migração que preserve os registros.

## 7. PWA e GitHub Pages

- O app ficará em `https://USUARIO.github.io/REPOSITORIO/`. Não fixe `/` como caminho: configure o `base` do Vite a partir do nome do repositório ou de uma variável de ambiente.
- Ajuste `start_url`, `scope`, ícones e service worker para o mesmo caminho.
- Depois da primeira visita, o app deve abrir e registrar gastos sem internet.
- Quando houver nova versão, mostre "Atualizar agora", sem recarregar a página no meio do uso.
- Crie o workflow em `.github/workflows/`, disparado por push na `main`: instalar, verificar tipos, lint, testar, compilar e só então publicar. Se algo falhar, não publique.
- No README, explique como rodar no computador, testar, ativar em **Settings → Pages → Source: GitHub Actions**, publicar, instalar no celular e fazer um Release opcional.

## 8. Acessibilidade

Navegação por teclado, foco visível, rótulos em botões e campos, contraste adequado, áreas de toque de pelo menos 44 px e informação que não dependa só de cor. Novas mensagens do chat devem ser anunciadas por leitores de tela.

## 9. Testes que você deve executar

### 9.1 Frases obrigatórias

Data de referência: **quarta-feira, 18/03/2026**. Todas devem passar.

| Frase | Resultado esperado |
|---|---|
| gastei 32,50 no almoço ontem | despesa, R$ 32,50, Alimentação, 17/03 |
| uber 18 | despesa, R$ 18,00, Transporte, 18/03 |
| paguei R$ 1.200,00 de aluguel dia 5 | despesa, R$ 1.200,00, Moradia, 05/03 |
| recebi 2500 de salário | receita, R$ 2.500,00, Salário, 18/03 |
| mercado 150.75 anteontem | despesa, R$ 150,75, Mercado, 16/03 |
| comprei 2 pizzas por 80 reais | despesa, R$ 80,00, Alimentação, 18/03 |
| farmácia 45 segunda | despesa, R$ 45,00, Saúde, 16/03 |
| gastei 30 no cinema dia 25 | despesa, R$ 30,00, Lazer, 25/02 |
| 1,5 mil de aluguel | despesa, R$ 1.500,00, Moradia, 18/03 |
| guardei 100 para a viagem | aporte de R$ 100,00 na meta "viagem"; se ela não existir, oferecer criar |
| quanto gastei com transporte este mês? | responde o total, sem registrar |
| gastei no mercado | pergunta o valor, sem registrar |
| 50 reais | pergunta com o que foi, sem registrar |
| almoço 25 e uber 14 | pede um de cada vez, sem registrar |
| não gastei 50 no bar | não registra |

Crie pelo menos outras 25 frases variadas, com gírias, erros comuns e falta de acentos. Informe com honestidade quantas passaram e quais falharam.

### 9.2 Outros testes de lógica

Soma em centavos, viradas de mês e de ano, cada regra de dica (no limite, acima e abaixo), metas, backup exportado e reimportado sem perdas, arquivo inválido e migração do banco.

### 9.3 Testes no navegador (Playwright)

Rode sobre a versão compilada, com o mesmo subcaminho do GitHub Pages, em tela de celular e de computador:

1. Primeiro uso e registro de um gasto.
2. Editar, desfazer e excluir.
3. Recarregar a página e confirmar que os dados continuam.
4. Criar meta e ver o progresso mudar.
5. Conferir se os totais do relatório batem com o extrato.
6. Exportar, apagar tudo e importar.
7. Abrir e registrar sem internet.
8. Confirmar que não há requisições a outros domínios nem erros no console.

Tire capturas das telas principais, olhe cada uma e corrija problemas visuais. O que não puder ser testado aqui, como a instalação em celulares reais, entre em uma lista de teste manual. Não marque como testado.

## 10. Etapas

0. **Plano.** Crie `docs/PLANO_MVP.md`, em linguagem acessível, com telas, fluxos, recursos necessários, modelo de dados, riscos e o esboço de validação da seção 11. **Pare e espere minha aprovação.**
1. Estrutura do projeto, testes e workflow.
2. Interpretação de frases e categorias, com testes.
3. Banco de dados, chat e extrato.
4. Metas, perguntas e dicas.
5. Relatórios, backup e ajustes.
6. PWA, acessibilidade, testes no navegador e README.

Depois da aprovação do plano, siga até o fim sem pedir confirmação a cada etapa. Pare apenas se precisar mudar uma decisão deste documento ou fazer algo que exija autorização.

## 11. Validação com usuários (incluir no plano)

Convidar de 5 a 8 iniciantes para usar por uma semana. Metas iniciais, a ajustar após o teste:

- primeiro gasto registrado em menos de 1 minuto, sem ajuda;
- pelo menos 8 em cada 10 frases entendidas sem correção;
- maioria ainda registrando no 7º dia.

Como não há servidor nem rastreamento, inclua um roteiro de observação e um questionário curto. Não peça aos participantes o backup nem dados financeiros.

## 12. Quando está pronto

- Verificação de tipos, lint, testes e build passam.
- As frases obrigatórias passam.
- Os fluxos da seção 9.3 passam.
- O README e o plano estão atualizados.

Ao terminar, entregue um relatório curto com: o que foi feito, comandos executados e seus resultados, o que falhou ou não foi testado, limitações conhecidas e os passos que eu preciso fazer para publicar.
