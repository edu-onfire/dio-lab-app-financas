export const APP_NAME = 'sobra';

const NAVIGATION = [
  { label: 'Início', href: '#/' },
  { label: 'Extrato', href: '#/extrato' },
  { label: 'Metas', href: '#/metas' },
  { label: 'Relatórios', href: '#/relatorios' },
  { label: 'Ajustes', href: '#/ajustes' },
] as const;

/**
 * Shell mínimo da Etapa 1: apenas esqueleto, navegação por hash e
 * acessibilidade básica. As telas chegam nas etapas seguintes.
 */
export function App() {
  return (
    <div className="app">
      <header className="app-header">
        <p className="app-name">{APP_NAME}</p>
        <nav aria-label="Principal">
          <ul className="app-nav">
            {NAVIGATION.map((item) => (
              <li key={item.href}>
                <a href={item.href}>{item.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="app-main">
        <h1>Organize suas finanças conversando</h1>
        <p>
          Escreva gastos e receitas como falaria com alguém, por exemplo:
          “gastei 32,50 no almoço ontem”. O app está sendo montado etapa por
          etapa.
        </p>
      </main>
    </div>
  );
}
