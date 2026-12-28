import { useMemo, useState } from 'react';

import { formatarCentavos, nomeDoMes } from '../lib/dinheiro';
import {
  percentualParaBarra,
  progressoJuntar,
  progressoLimite,
  situacaoMetaTexto,
  textoPrazo,
} from '../lib/metas';
import type { MudancasMeta } from '../lib/repositorio';
import type { Meta, Transacao } from '../lib/tipos';
import { FormularioMeta } from './FormularioMeta';
import type { DadosFormularioMeta } from './FormularioMeta';

interface Propriedades {
  metas: readonly Meta[];
  transacoes: readonly Transacao[];
  referencia: string;
  onCriar: (dados: Omit<Meta, 'id' | 'criadaEm'>) => Promise<Meta>;
  onEditar: (id: string, mudancas: MudancasMeta) => Promise<Meta>;
  onExcluir: (id: string) => Promise<void>;
}

function CartaoMeta({
  meta,
  transacoes,
  referencia,
  onEditar,
  onExcluir,
}: {
  meta: Meta;
  transacoes: readonly Transacao[];
  referencia: string;
  onEditar: (id: string, mudancas: MudancasMeta) => Promise<Meta>;
  onExcluir: (id: string) => Promise<void>;
}) {
  const [editando, setEditando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  const progresso = useMemo(() => {
    if (meta.tipo === 'limite') {
      const p = progressoLimite(meta, transacoes, referencia);
      return {
        percentual: p.percentual,
        atualTexto: `${formatarCentavos(p.gastoCentavos)} de ${formatarCentavos(meta.valorAlvoCentavos)} gastos em ${meta.categoria} (${nomeDoMes(referencia)})`,
        nivel: p.nivel,
      };
    }
    const p = progressoJuntar(meta, transacoes, referencia);
    return {
      percentual: p.percentual,
      atualTexto: `${formatarCentavos(p.juntadoCentavos)} de ${formatarCentavos(meta.valorAlvoCentavos)} juntados`,
      nivel: 'ok' as const,
    };
  }, [meta, transacoes, referencia]);

  const percentualBarra = percentualParaBarra(progresso.percentual);

  async function salvar(dados: DadosFormularioMeta) {
    await onEditar(meta.id, dados);
    setEditando(false);
  }

  async function excluir() {
    await onExcluir(meta.id);
  }

  if (editando) {
    return (
      <li className="cartao-meta">
        <FormularioMeta
          meta={meta}
          onSalvar={(dados) => void salvar(dados)}
          onCancelar={() => setEditando(false)}
        />
      </li>
    );
  }

  return (
    <li className="cartao-meta">
      <div className="meta-topo">
        <h2>{meta.nome}</h2>
        <span className="meta-tipo">
          {meta.tipo === 'limite'
            ? `Limite de gasto · ${meta.categoria ?? ''}`
            : 'Juntar dinheiro'}
        </span>
      </div>

      <div
        className="barra-progresso"
        role="progressbar"
        aria-label={`Progresso da meta ${meta.nome}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentualBarra}
        aria-valuetext={`${percentualBarra}%`}
      >
        <div
          className={`barra-progresso-preenchimento nivel-${progresso.nivel}`}
          style={{ width: `${percentualBarra}%` }}
        />
      </div>

      <p className="meta-numeros">
        {progresso.atualTexto} —{' '}
        <strong>
          {progresso.percentual.toLocaleString('pt-BR')}%
        </strong>
      </p>

      {meta.tipo === 'juntar' && meta.prazo && (
        <p className="meta-prazo">Prazo: {textoPrazo(meta.prazo, referencia)}</p>
      )}

      {meta.tipo === 'limite' && progresso.nivel === 'atencao' && (
        <p className="meta-alerta">Você já passou de 80% do limite deste mês.</p>
      )}
      {meta.tipo === 'limite' && progresso.nivel === 'estourado' && (
        <p className="meta-alerta" role="status">
          O limite de 100% foi atingido neste mês.
        </p>
      )}

      <p className="meta-situacao">{situacaoMetaTexto(meta, transacoes, referencia)}</p>

      <div className="transacao-acoes">
        <button type="button" className="botao pequeno" onClick={() => setEditando(true)}>
          Editar
        </button>
        {confirmando ? (
          <>
            <span>Excluir esta meta? Os aportes já registrados continuam no extrato.</span>
            <button
              type="button"
              className="botao pequeno perigo"
              onClick={() => void excluir()}
            >
              Sim, excluir
            </button>
            <button
              type="button"
              className="botao pequeno"
              onClick={() => setConfirmando(false)}
            >
              Não
            </button>
          </>
        ) : (
          <button type="button" className="botao pequeno" onClick={() => setConfirmando(true)}>
            Excluir
          </button>
        )}
      </div>
    </li>
  );
}

export function Metas({
  metas,
  transacoes,
  referencia,
  onCriar,
  onEditar,
  onExcluir,
}: Propriedades) {
  const [criando, setCriando] = useState(false);

  async function salvarNova(dados: DadosFormularioMeta) {
    await onCriar(dados);
    setCriando(false);
  }

  return (
    <section aria-label="Metas">
      <div className="metas-topo">
        <h1>Metas</h1>
        {!criando && (
          <button type="button" className="botao primario" onClick={() => setCriando(true)}>
            Nova meta
          </button>
        )}
      </div>

      <p>
        Dois tipos: <strong>limite de gasto</strong> por categoria no mês (com
        aviso aos 80% e 100%) e <strong>juntar dinheiro</strong> para um
        objetivo, com aportes pelo chat — por exemplo, “guardei 100 para a
        viagem”. Aporte não conta como despesa.
      </p>

      {criando ? (
        <FormularioMeta
          onSalvar={(dados) => void salvarNova(dados)}
          onCancelar={() => setCriando(false)}
        />
      ) : metas.length === 0 ? (
        <p className="vazio">
          Nenhuma meta ainda. Toque em “Nova meta” para criar a primeira —
          por exemplo, juntar R$ 300 para um presente ou limitar Mercado a
          R$ 600 no mês.
        </p>
      ) : (
        <ul className="lista-metas">
          {metas.map((meta) => (
            <CartaoMeta
              key={meta.id}
              meta={meta}
              transacoes={transacoes}
              referencia={referencia}
              onEditar={onEditar}
              onExcluir={onExcluir}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
