# 💸 sobra — App de Finanças Pessoais com Vibe Coding

Projeto desenvolvido para um Desafio de Projeto da DIO. É um app de organização financeira em que você registra gastos conversando, em linguagem natural.

🔗 **Acesse o app:** https://edu-onfire.github.io/dio-lab-app-financas

## 🛠️ Ferramentas utilizadas

| Ferramenta | Uso no projeto |
|---|---|
| Claude Sonnet 5.6 | Refinamento da ideia e do prompt |
| OpenCode com Muse Ember 1.1 Free | Desenvolvimento do app |
| GitHub Actions e GitHub Pages | Testes e publicação |

## 📝 PRD resumido

O prompt completo entregue ao agente é extenso e está em um arquivo separado: [PROMPT.md](PROMPT.md).

### Problema

Muitas pessoas desistem de controlar os gastos porque os apps exigem muita digitação em formulários e oferecem pouca personalização.

### Público-alvo

Iniciantes que querem organizar as finanças de forma prática e sem complicação.

### Funcionalidades-chave

1. Registro de gastos e receitas pelo chat.
2. Classificação automática das transações.
3. Definição e acompanhamento de metas.
4. Dicas de economia do "Agente Financeiro".
5. Relatórios simples e personalizáveis.

## 💬 Interação com o agente

O trabalho foi dividido em etapas. O agente recebeu o `PROMPT.md` com a orientação de planejar antes de programar:

```text
Leia o PROMPT.md e execute a Etapa 0.
```

O planejamento está em [docs/PLANO_MVP.md](docs/PLANO_MVP.md). Depois dele, o desenvolvimento seguiu pelas etapas definidas no prompt.

## 🎯 Resultado: o que o app faz

<img width="700" alt="screenshot do web app" src="Screenshot_20261229_093204.png"/>

- **Chat:** entende frases como *"gastei 32,50 no almoço ontem"*, mostra o que registrou e permite editar ou desfazer.
- **Categorias:** classifica automaticamente e aprende com as correções.
- **Perguntas:** responde, por exemplo, *"quanto gastei com transporte este mês?"*.
- **Extrato:** lista os registros, com busca, filtros, edição e exclusão.
- **Metas:** limite de gasto por categoria ou dinheiro a juntar, com barra de progresso.
- **Relatórios:** totais, gastos por categoria e evolução mensal.
- **Dicas:** baseadas em regras e cálculos sobre os seus registros, sem IA generativa.
- **Backup:** exportação e importação em JSON e exportação em CSV.
- **PWA:** pode ser instalado e funciona sem internet depois da primeira visita.

## ♿ Acessibilidade e Design Universal

O projeto busca usar linguagem simples e navegação clara. Inclui atalho para o conteúdo, campos com rótulos e anúncio de novas mensagens para leitores de tela. O teste com leitores de tela em aparelhos reais está no [roteiro de teste manual](docs/TESTE_MANUAL.md). Comandos por voz e retorno sonoro não fazem parte desta versão.

## 🔒 Privacidade

Os dados ficam salvos somente no navegador do aparelho, sem login e sem envio a um servidor. Eles não sincronizam entre aparelhos e podem ser perdidos se os dados do navegador forem apagados, por isso vale fazer backup.

## 💻 Como rodar no computador

É preciso ter o Node.js 22 ou mais recente.

```bash
npm install
npm run dev
```

Abra `http://localhost:5173/sobra/`.

Para verificar o projeto:

```bash
npm run check                    # tipos, lint, testes e build
npx playwright install chromium  # apenas na primeira vez
npm run test:e2e                 # testes no navegador
```

## 🧠 Reflexão

### O que funcionou bem?

Refinar o prompt antes de programar ajudou a definir o que o agente deveria e não deveria fazer. As etapas, as frases de exemplo com resultado esperado e os testes deram critérios claros para conferir o trabalho.

### Quais são as limitações?

- O app entende as frases por regras, então nem todo jeito de escrever é reconhecido.
- Não há sincronização entre celular e computador.
- Ainda falta a validação com 5 a 8 usuários iniciantes prevista no plano.

### O que aprendi sobre conversar com IAs?

Quanto mais claro é o pedido, melhor é o resultado. Explicar o objetivo, os limites e como o trabalho será testado evita que a IA precise adivinhar. Também aprendi que vale tirar dúvidas e discutir a solução antes de pedir o código.
