# Teste manual — o que só dá para conferir em aparelho real

Estes itens **não** foram testados automaticamente (os testes robóticos
cobrem lógica e o fluxo no navegador de desenvolvimento). Confira em um
celular real antes de divulgar o app.

## Instalação

- [ ] Android/Chrome: abrir o endereço publicado, tocar em “Instalar app” e
      confirmar que o ícone “sobra” aparece e abre em tela cheia.
- [ ] iPhone/Safari: Compartilhar → Adicionar à Tela de Início; abrir pelo
      ícone e confirmar que funciona.
- [ ] Abrir o app instalado **sem internet** (modo avião) e registrar um gasto.
- [ ] Instalar **antes** de registrar dados e conferir que os dados continuam
      após fechar e reabrir o app dias depois.

## Persistência

- [ ] Registrar gastos, fechar totalmente o navegador, reabrir no dia seguinte
      e conferir o extrato intacto.
- [ ] Limpar os dados do navegador para o site e confirmar o comportamento
      esperado (os dados somem — é o aviso que o app mostra; o backup deve
      restaurar tudo).

## Atualização

- [ ] Publicar uma versão nova (push na `main`) com o app aberto e conferir o
      aviso “Atualizar agora”, sem recarregar a página sozinha.
- [ ] Tocar em “Atualizar agora” e confirmar que o app volta com os dados.

## Acessibilidade com tecnologia assistiva

- [ ] Navegar só pelo teclado (Tab/Shift+Tab/Enter/Espaço) do início ao fim:
      registrar um gasto, editar no extrato e criar uma meta.
- [ ] Conferir foco visível em todos os botões e campos.
- [ ] Com leitor de tela (TalkBack/VoiceOver), registrar um gasto e conferir
      se a confirmação do chat é anunciada.
- [ ] Conferir a barra de progresso da meta com leitor de tela (role
      progressbar com o percentual em texto).

## Backup em aparelho real

- [ ] Exportar o backup JSON no celular e reimportá-lo (juntar e substituir)
      em outro navegador do mesmo aparelho.
- [ ] Abrir o CSV exportado no app de planilhas do celular.
