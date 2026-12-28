interface Propriedades {
  onComecar: () => void;
  podeInstalar?: boolean;
  onInstalar?: () => void;
}

export function BoasVindas({ onComecar, podeInstalar, onInstalar }: Propriedades) {
  return (
    <section className="boas-vindas" aria-label="Boas-vindas">
      <h1>Oi! Bem-vindo ao sobra</h1>
      <p>
        Aqui você organiza suas finanças escrevendo como falaria com alguém —
        sem formulários longos. Por exemplo:
      </p>
      <ul className="exemplos">
        <li>“gastei 32,50 no almoço ontem”</li>
        <li>“recebi 2500 de salário”</li>
        <li>“quanto gastei com transporte este mês?”</li>
      </ul>
      <p>
        <strong>Onde ficam seus dados?</strong> Só neste navegador, neste
        aparelho. Eles não são enviados para nenhum servidor e não
        sincronizam entre aparelhos. Se você limpar os dados do navegador,
        os registros podem se perder — por isso vale fazer backup em Ajustes
        quando ele estiver disponível.
      </p>
      <p>
        Você também pode instalar o sobra na tela inicial do celular: no
        Android, use “Instalar app” quando o navegador oferecer; no iPhone,
        use Compartilhar → Adicionar à Tela de Início.
      </p>
      <div className="formulario-acoes">
        <button type="button" className="botao primario" onClick={onComecar}>
          Começar
        </button>
        {podeInstalar && onInstalar && (
          <button type="button" className="botao" onClick={onInstalar}>
            Instalar o sobra
          </button>
        )}
      </div>
    </section>
  );
}
