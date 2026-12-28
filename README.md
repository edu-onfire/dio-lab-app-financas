# sobra

Organize suas finanças **conversando**: escreva “gastei 32,50 no almoço ontem”
e o app entende, classifica e guarda — sem formulários longos. Você pode
perguntar (“quanto gastei com transporte este mês?”), criar metas (limite de
gasto ou juntar dinheiro), receber dicas simples de economia e ver relatórios.

O sobra é um **PWA** (site instalável): funciona offline depois da primeira
visita e **não envia nenhum dado para servidor nenhum** — tudo fica no
IndexedDB do seu navegador, neste aparelho. Sem login, sem anúncios, sem
rastreadores. O tom é educativo e acolhedor: o app nunca julga seus gastos.

## Rodar no computador

Pré-requisito: **Node.js 22 ou maior** e npm.

```bash
npm install        # baixa as dependências (usa o package-lock.json)
npm run dev        # ambiente de desenvolvimento
```

Abra **http://localhost:5173/sobra/** no navegador.

Outros comandos:

| Comando | O que faz |
|---|---|
| `npm run build` | verifica tipos e gera a versão final em `dist/` (site no subcaminho `/sobra/`) |
| `npm run preview` | serve a versão compilada para testar como ela vai ao ar |
| `npm run typecheck` | só a verificação de tipos do TypeScript |
| `npm run lint` | só o ESLint |
| `npm test` | testes de lógica (interpretação de frases, categorias, metas, dicas, relatórios, backup) |
| `npm run test:e2e` | testes no navegador (Playwright) sobre a versão compilada |
| `npm run check` | tipos + lint + testes + build, tudo de uma vez |

Para rodar os testes no navegador pela primeira vez, baixe o navegador do
Playwright:

```bash
npx playwright install chromium
```

## Usar no dia a dia

1. **Primeiro uso:** a tela de boas-vindas explica os exemplos, onde os dados
   ficam e como instalar. Recomendamos instalar antes de registrar.
2. **Registrar:** escreva no chat como você falaria — “uber 18”, “paguei
   R$ 1.200,00 de aluguel dia 5”, “recebi 2500 de salário”, “guardei 100 para
   a viagem”. O app mostra o que entendeu, com **Editar** e **Desfazer**. Se
   faltar alguma informação, ele pergunta; se houver dois gastos na mesma
   frase, pede um de cada vez.
3. **Extrato:** lista por data, com busca e filtros (tipo, categoria,
   período), edição e exclusão com confirmação.
4. **Metas:** limite de gasto por categoria no mês (avisa aos 80% e 100%) ou
   juntar dinheiro para um objetivo, com barra de progresso.
5. **Relatórios:** totais, gastos por categoria, evolução mês a mês e resumo
   em texto, por período e categoria.
6. **Ajustes:** categorias aprendidas (você pode “esquecer” uma associação),
   backup, privacidade e apagar todos os dados.

## Backup e privacidade

- **Exportar backup (JSON)** baixa um arquivo com tudo (transações, metas e
  categorias aprendidas), com número de versão. Guarde-o em lugar seguro.
- **Exportar planilha (CSV)** baixa uma tabela para abrir em programas de
  planilha (células que começariam com `=`, `+`, `-` ou `@` são neutralizadas).
- **Importar backup** valida o arquivo inteiro antes de tocar nos dados e
  pergunta se é para **juntar** (mantém o atual; códigos repetidos são
  trocados) ou **substituir**. Arquivo inválido não altera nada.
- Os dados ficam só neste navegador e **não sincronizam** entre aparelhos.
  Se você limpar os dados do navegador, os registros podem se perder — faça
  backup com frequência. O app pede ao navegador para guardar o
  armazenamento como persistente, mas quem decide é o navegador.
- O app lembra você de fazer backup em Ajustes quando há registros novos e o
  último backup passou de 14 dias.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub. **Dica:** nomeie-o `sobra` — o caminho
   padrão do app (`/sobra/`) assume esse nome, mas o workflow calcula o
   caminho a partir do nome real do repositório, então outro nome também
   funciona.
2. Envie o código para a branch `main` (o workflow é disparado por push nela).
3. Na página do repositório, vá em **Settings → Pages → Source: GitHub
   Actions** e ative assim.
4. A cada push na `main`, o GitHub Actions roda: `npm ci` → tipos → lint →
   testes de lógica → build → testes no navegador → **só então publica**.
   Se qualquer etapa falhar, nada é publicado. O endereço será
   `https://SEU-USUARIO.github.io/<repositorio>/`.
5. (Opcional) **Release:** em **Releases → Create a new release**, crie uma
   tag como `v0.1.0` com notas do que mudou. A Release é só um marco
   histórico — o site publicado é o do passo 4.

Nunca fixe o caminho `/` no `vite.config.ts`: ele usa a variável de ambiente
`VITE_BASE_PATH` (o workflow a preenche com o nome do repositório).

## Instalar no celular

- **Android/Chrome:** abra o endereço do app e toque em **Instalar app**
  quando o navegador oferecer (o sobra também mostra um botão quando o
  convite aparece).
- **iPhone/Safari:** toque em **Compartilhar → Adicionar à Tela de Início**.
- Depois da primeira visita, o app abre e registra gastos **sem internet**.
- Quando sair uma versão nova, aparece um aviso **“Atualizar agora”** — nada
  é recarregado no meio do uso sem você tocar.

## Estrutura do projeto

```
src/
  lib/            lógica pura e testável (interpretação, categorias, banco,
                  metas, dicas, relatórios, backup, conversa)
  componentes/    telas (Chat, Extrato, Metas, Relatórios, Ajustes)
  hooks/          estado e acesso ao banco (useSobra)
  App.tsx         navegação por hash (#/extrato etc.)
tests/e2e/        testes no navegador (Playwright)
docs/PLANO_MVP.md plano do produto e validação com usuários
```

## Limitações do MVP (de propósito)

Sem login ou sincronização, sem integração com banco, sem leitura de recibos,
sem voz e sem transações recorrentes automáticas. As dicas do Agente
Financeiro são só regras e cálculos em código (sem IA generativa) e nunca
recomendam investimentos, empréstimos ou produtos financeiros.

## Validação com usuários e teste manual

O plano de validação com 5–8 iniciantes por uma semana está em
`docs/PLANO_MVP.md` (seção 11). O que só pode ser conferido em aparelhos
reais (instalação no Android/iPhone, comportamento com o tempo, leitores de
tela) está em `docs/TESTE_MANUAL.md` — nada disso foi marcado como testado
automaticamente.
