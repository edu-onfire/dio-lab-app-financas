import { useId, useState } from 'react';
import type { FormEvent } from 'react';

import { CATEGORIAS_DESPESA } from '../lib/categorias';
import { centavosParaTexto } from '../lib/dinheiro';
import { valorParaCentavos } from '../lib/interpretar';
import type { MudancasMeta } from '../lib/repositorio';
import type { Meta, TipoMeta } from '../lib/tipos';

export interface DadosFormularioMeta {
  tipo: TipoMeta;
  nome: string;
  categoria: string | null;
  valorAlvoCentavos: number;
  prazo: string | null;
}

interface Propriedades {
  meta?: Meta;
  nomeInicial?: string;
  onSalvar: (dados: DadosFormularioMeta) => void;
  onCancelar: () => void;
}

export function FormularioMeta({ meta, nomeInicial, onSalvar, onCancelar }: Propriedades) {
  const prefixo = useId();
  const [tipo, setTipo] = useState<TipoMeta>(meta?.tipo ?? 'juntar');
  const [nome, setNome] = useState(meta?.nome ?? nomeInicial ?? '');
  const [categoria, setCategoria] = useState<string>(meta?.categoria ?? CATEGORIAS_DESPESA[0]!);
  const [valorTexto, setValorTexto] = useState(
    meta ? centavosParaTexto(meta.valorAlvoCentavos) : '',
  );
  const [prazo, setPrazo] = useState(meta?.prazo ?? '');
  const [erro, setErro] = useState<string | null>(null);

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    const valorAlvoCentavos = valorParaCentavos(valorTexto.trim(), false);
    if (!nome.trim()) {
      setErro('Dê um nome para a meta, por exemplo viagem.');
      return;
    }
    if (valorAlvoCentavos === null || valorAlvoCentavos <= 0) {
      setErro('Escreva um valor válido, por exemplo 500 ou 1.200,00.');
      return;
    }
    if (tipo === 'limite' && !categoria) {
      setErro('Escolha a categoria do limite.');
      return;
    }
    if (prazo && !/^\d{4}-\d{2}-\d{2}$/.test(prazo)) {
      setErro('Escolha uma data válida para o prazo, ou deixe em branco.');
      return;
    }
    onSalvar({
      tipo,
      nome: nome.trim(),
      categoria: tipo === 'limite' ? categoria : null,
      valorAlvoCentavos,
      prazo: tipo === 'juntar' && prazo ? prazo : null,
    });
  }

  return (
    <form className="formulario" onSubmit={aoEnviar} noValidate>
      <div className="campo">
        <label htmlFor={`${prefixo}-nome`}>Nome da meta</label>
        <input
          id={`${prefixo}-nome`}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex.: viagem, mercado do mês"
        />
      </div>
      <div className="campo">
        <label htmlFor={`${prefixo}-tipo`}>Tipo de meta</label>
        <select
          id={`${prefixo}-tipo`}
          value={tipo}
          onChange={(e) => setTipo(e.target.value as TipoMeta)}
        >
          <option value="juntar">Juntar dinheiro</option>
          <option value="limite">Limite de gasto por mês</option>
        </select>
      </div>
      {tipo === 'limite' && (
        <div className="campo">
          <label htmlFor={`${prefixo}-categoria`}>Categoria do limite</label>
          <select
            id={`${prefixo}-categoria`}
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
          >
            {CATEGORIAS_DESPESA.filter((c) => c !== 'Outros').map((opcao) => (
              <option key={opcao} value={opcao}>
                {opcao}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="campo">
        <label htmlFor={`${prefixo}-valor`}>
          {tipo === 'limite' ? 'Limite por mês (R$)' : 'Valor a juntar (R$)'}
        </label>
        <input
          id={`${prefixo}-valor`}
          inputMode="decimal"
          value={valorTexto}
          onChange={(e) => setValorTexto(e.target.value)}
          placeholder="Ex.: 500"
        />
      </div>
      {tipo === 'juntar' && (
        <div className="campo">
          <label htmlFor={`${prefixo}-prazo`}>Prazo (opcional)</label>
          <input
            id={`${prefixo}-prazo`}
            type="date"
            value={prazo}
            onChange={(e) => setPrazo(e.target.value)}
          />
        </div>
      )}
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <div className="formulario-acoes">
        <button type="submit" className="botao primario">
          Salvar meta
        </button>
        <button type="button" className="botao" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export type { MudancasMeta };
