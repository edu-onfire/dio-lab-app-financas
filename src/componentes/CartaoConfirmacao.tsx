import { formatarCentavos, formatarData } from '../lib/dinheiro';
import type { Transacao } from '../lib/tipos';

interface Propriedades {
  transacao: Transacao;
  onEditar: (id: string) => void;
  onDesfazer: (id: string) => void;
}

const ROTULOS: Record<Transacao['tipo'], string> = {
  despesa: 'Despesa',
  receita: 'Receita',
  aporte: 'Aporte em meta',
};

export function CartaoConfirmacao({ transacao, onEditar, onDesfazer }: Propriedades) {
  const categoriaPadrao =
    transacao.categoria === 'Outros' || transacao.categoria === 'Outras receitas';

  return (
    <div className="cartao-confirmacao">
      <p className="cartao-titulo">
        {ROTULOS[transacao.tipo]}: {formatarCentavos(transacao.valorCentavos)}
      </p>
      <p>
        {transacao.descricao} · {transacao.categoria} · {formatarData(transacao.data)}
      </p>
      {categoriaPadrao && (
        <p className="cartao-dica">
          Não conhecia essa categoria, então usei “{transacao.categoria}”. Se
          quiser, toque em Editar para trocar — eu aprendo para as próximas vezes.
        </p>
      )}
      <div className="cartao-acoes">
        <button type="button" className="botao" onClick={() => onEditar(transacao.id)}>
          Editar
        </button>
        <button type="button" className="botao" onClick={() => onDesfazer(transacao.id)}>
          Desfazer
        </button>
      </div>
    </div>
  );
}
