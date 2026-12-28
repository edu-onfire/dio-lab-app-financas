import { useId, useState } from 'react';
import type { FormEvent } from 'react';

import { CATEGORIAS_DESPESA, CATEGORIAS_RECEITA } from '../lib/categorias';
import { centavosParaTexto } from '../lib/dinheiro';
import { valorParaCentavos } from '../lib/interpretar';
import type { MudancasTransacao } from '../lib/repositorio';
import type { Transacao, TipoTransacaoBanco } from '../lib/tipos';

interface Propriedades {
  transacao: Transacao;
  onSalvar: (mudancas: MudancasTransacao) => void;
  onCancelar: () => void;
}

function categoriasDoTipo(tipo: TipoTransacaoBanco): readonly string[] {
  if (tipo === 'receita') return CATEGORIAS_RECEITA;
  if (tipo === 'aporte') return ['Aporte'];
  return CATEGORIAS_DESPESA;
}

export function FormularioTransacao({ transacao, onSalvar, onCancelar }: Propriedades) {
  const prefixo = useId();
  const [tipo, setTipo] = useState<TipoTransacaoBanco>(transacao.tipo);
  const [descricao, setDescricao] = useState(transacao.descricao);
  const [valorTexto, setValorTexto] = useState(centavosParaTexto(transacao.valorCentavos));
  const [categoria, setCategoria] = useState(transacao.categoria);
  const [data, setData] = useState(transacao.data);
  const [erro, setErro] = useState<string | null>(null);

  function trocarTipo(novoTipo: TipoTransacaoBanco) {
    setTipo(novoTipo);
    const opcoes = categoriasDoTipo(novoTipo);
    if (!opcoes.includes(categoria)) {
      setCategoria(opcoes[0]!);
    }
  }

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    const valorCentavos = valorParaCentavos(valorTexto.trim(), false);
    if (valorCentavos === null || valorCentavos <= 0) {
      setErro('Escreva um valor válido, por exemplo 32,50.');
      return;
    }
    if (!descricao.trim()) {
      setErro('Escreva uma descrição, por exemplo mercado.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
      setErro('Escolha uma data válida.');
      return;
    }
    onSalvar({
      tipo,
      valorCentavos,
      categoria,
      descricao: descricao.trim(),
      data,
    });
  }

  return (
    <form className="formulario" onSubmit={aoEnviar} noValidate>
      <div className="campo">
        <label htmlFor={`${prefixo}-descricao`}>Descrição</label>
        <input
          id={`${prefixo}-descricao`}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
      </div>
      <div className="campo">
        <label htmlFor={`${prefixo}-valor`}>Valor (R$)</label>
        <input
          id={`${prefixo}-valor`}
          inputMode="decimal"
          value={valorTexto}
          onChange={(e) => setValorTexto(e.target.value)}
        />
      </div>
      <div className="campo">
        <label htmlFor={`${prefixo}-tipo`}>Tipo</label>
        <select
          id={`${prefixo}-tipo`}
          value={tipo}
          onChange={(e) => trocarTipo(e.target.value as TipoTransacaoBanco)}
        >
          <option value="despesa">Despesa</option>
          <option value="receita">Receita</option>
          <option value="aporte">Aporte em meta</option>
        </select>
      </div>
      <div className="campo">
        <label htmlFor={`${prefixo}-categoria`}>Categoria</label>
        <select
          id={`${prefixo}-categoria`}
          value={categoria}
          onChange={(e) => setCategoria(e.target.value)}
        >
          {categoriasDoTipo(tipo).map((opcao) => (
            <option key={opcao} value={opcao}>
              {opcao}
            </option>
          ))}
        </select>
      </div>
      <div className="campo">
        <label htmlFor={`${prefixo}-data`}>Data</label>
        <input
          id={`${prefixo}-data`}
          type="date"
          value={data}
          onChange={(e) => setData(e.target.value)}
        />
      </div>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <div className="formulario-acoes">
        <button type="submit" className="botao primario">
          Salvar
        </button>
        <button type="button" className="botao" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
