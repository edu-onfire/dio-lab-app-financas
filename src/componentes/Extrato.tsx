import { useId, useMemo, useState } from 'react';

import { CATEGORIAS_DESPESA, CATEGORIAS_RECEITA } from '../lib/categorias';
import { formatarCentavos, formatarData } from '../lib/dinheiro';
import type { MudancasTransacao } from '../lib/repositorio';
import type { Transacao, TipoTransacaoBanco } from '../lib/tipos';
import { FormularioTransacao } from './FormularioTransacao';

interface Propriedades {
  transacoes: readonly Transacao[];
  referencia: string;
  editandoId: string | null;
  onEditar: (id: string, mudancas: MudancasTransacao) => Promise<Transacao>;
  onRemover: (id: string) => Promise<void>;
  onFecharEdicao: () => void;
}

type PeriodoFiltro = 'todas' | 'este-mes' | 'mes-passado' | 'ultimos-3-meses';

const TODAS_CATEGORIAS = [...CATEGORIAS_DESPESA, ...CATEGORIAS_RECEITA, 'Aporte'];
const DIAS_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'] as const;

function nomeDiaSemana(dataISO: string): string {
  const [ano, mes, dia] = dataISO.split('-').map(Number) as [number, number, number];
  return DIAS_SEMANA[new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()]!;
}

function rotuloValor(t: Transacao): string {
  if (t.tipo === 'receita') return `+ ${formatarCentavos(t.valorCentavos)}`;
  if (t.tipo === 'aporte') return `${formatarCentavos(t.valorCentavos)} (aporte)`;
  return `− ${formatarCentavos(t.valorCentavos)}`;
}

export function Extrato({
  transacoes,
  referencia,
  editandoId,
  onEditar,
  onRemover,
  onFecharEdicao,
}: Propriedades) {
  const prefixo = useId();
  const [busca, setBusca] = useState('');
  const [tipo, setTipo] = useState<TipoTransacaoBanco | 'todas'>('todas');
  const [categoria, setCategoria] = useState<string>('todas');
  const [periodo, setPeriodo] = useState<PeriodoFiltro>('todas');
  const [editando, setEditando] = useState<string | null>(editandoId);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState<string | null>(null);

  const filtradas = useMemo(() => {
    let lista = [...transacoes];
    if (tipo !== 'todas') lista = lista.filter((t) => t.tipo === tipo);
    if (categoria !== 'todas') lista = lista.filter((t) => t.categoria === categoria);
    if (periodo !== 'todas') {
      const [ano, mes] = referencia.split('-').map(Number) as [number, number, number];
      if (periodo === 'este-mes') {
        lista = lista.filter((t) => t.data.startsWith(referencia.slice(0, 7)));
      } else if (periodo === 'mes-passado') {
        const mesAnt = mes === 1 ? 12 : mes - 1;
        const anoAnt = mes === 1 ? ano - 1 : ano;
        const inicio = `${anoAnt}-${String(mesAnt).padStart(2, '0')}`;
        lista = lista.filter((t) => t.data.startsWith(inicio));
      } else {
        const mesInicio = mes - 2;
        const anoInicio = mesInicio < 1 ? ano - 1 : ano;
        const mesInicioStr = String(mesInicio < 1 ? mesInicio + 12 : mesInicio).padStart(2, '0');
        const inicio = `${anoInicio}-${mesInicioStr}-01`;
        lista = lista.filter((t) => t.data >= inicio && t.data <= referencia);
      }
    }
    const termo = busca.trim().toLowerCase();
    if (termo) {
      lista = lista.filter((t) =>
        `${t.descricao} ${t.categoria}`.toLowerCase().includes(termo),
      );
    }
    return lista;
  }, [transacoes, tipo, categoria, periodo, busca, referencia]);

  const grupos = useMemo(() => {
    const mapa = new Map<string, Transacao[]>();
    for (const t of filtradas) {
      const grupo = mapa.get(t.data) ?? [];
      grupo.push(t);
      mapa.set(t.data, grupo);
    }
    return [...mapa.entries()];
  }, [filtradas]);

  const totalDespesas = filtradas
    .filter((t) => t.tipo === 'despesa')
    .reduce((soma, t) => soma + t.valorCentavos, 0);
  const totalReceitas = filtradas
    .filter((t) => t.tipo === 'receita')
    .reduce((soma, t) => soma + t.valorCentavos, 0);

  async function salvarEdicao(id: string, mudancas: MudancasTransacao) {
    await onEditar(id, mudancas);
    setEditando(null);
    onFecharEdicao();
  }

  async function confirmarExclusao(id: string) {
    await onRemover(id);
    setConfirmandoExclusao(null);
    if (editando === id) setEditando(null);
  }

  return (
    <section aria-label="Extrato">
      <h1>Extrato</h1>

      <div className="filtros">
        <div className="campo">
          <label htmlFor={`${prefixo}-busca`}>Buscar</label>
          <input
            id={`${prefixo}-busca`}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Ex.: uber, mercado…"
          />
        </div>
        <div className="campo">
          <label htmlFor={`${prefixo}-tipo`}>Tipo</label>
          <select
            id={`${prefixo}-tipo`}
            value={tipo}
            onChange={(e) => setTipo(e.target.value as TipoTransacaoBanco | 'todas')}
          >
            <option value="todas">Todos</option>
            <option value="despesa">Despesas</option>
            <option value="receita">Receitas</option>
            <option value="aporte">Aportes em meta</option>
          </select>
        </div>
        <div className="campo">
          <label htmlFor={`${prefixo}-categoria`}>Categoria</label>
          <select
            id={`${prefixo}-categoria`}
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
          >
            <option value="todas">Todas</option>
            {TODAS_CATEGORIAS.map((opcao) => (
              <option key={opcao} value={opcao}>
                {opcao}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={`${prefixo}-periodo`}>Período</label>
          <select
            id={`${prefixo}-periodo`}
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value as PeriodoFiltro)}
          >
            <option value="todas">Todo o período</option>
            <option value="este-mes">Este mês</option>
            <option value="mes-passado">Mês passado</option>
            <option value="ultimos-3-meses">Últimos 3 meses</option>
          </select>
        </div>
      </div>

      {transacoes.length === 0 ? (
        <p className="vazio">
          Nada registrado ainda. Volte ao Início e escreva, por exemplo:
          “gastei 32,50 no almoço ontem”.
        </p>
      ) : filtradas.length === 0 ? (
        <p className="vazio">Nenhum registro com esses filtros.</p>
      ) : (
        <>
          <p className="totais-extrato">
            Receitas: {formatarCentavos(totalReceitas)} · Despesas:{' '}
            {formatarCentavos(totalDespesas)}
          </p>
          {grupos.map(([data, itens]) => (
            <div key={data} className="grupo-data">
              <h2>
                {formatarData(data)} <span className="dia-semana">({nomeDiaSemana(data)})</span>
              </h2>
              <ul className="lista-transacoes">
                {itens.map((t) => (
                  <li key={t.id} className="transacao">
                    {editando === t.id ? (
                      <FormularioTransacao
                        transacao={t}
                        onSalvar={(mudancas) => void salvarEdicao(t.id, mudancas)}
                        onCancelar={() => {
                          setEditando(null);
                          onFecharEdicao();
                        }}
                      />
                    ) : (
                      <>
                        <div className="transacao-info">
                          <span className="transacao-descricao">{t.descricao}</span>
                          <span className="transacao-categoria">{t.categoria}</span>
                        </div>
                        <span className={`transacao-valor ${t.tipo}`}>{rotuloValor(t)}</span>
                        <div className="transacao-acoes">
                          <button
                            type="button"
                            className="botao pequeno"
                            onClick={() => setEditando(t.id)}
                          >
                            Editar
                          </button>
                          {confirmandoExclusao === t.id ? (
                            <>
                              <span>Excluir mesmo?</span>
                              <button
                                type="button"
                                className="botao pequeno perigo"
                                onClick={() => void confirmarExclusao(t.id)}
                              >
                                Sim, excluir
                              </button>
                              <button
                                type="button"
                                className="botao pequeno"
                                onClick={() => setConfirmandoExclusao(null)}
                              >
                                Não
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="botao pequeno"
                              onClick={() => setConfirmandoExclusao(t.id)}
                            >
                              Excluir
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
