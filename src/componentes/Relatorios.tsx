import { useId, useMemo, useState } from 'react';

import { CATEGORIAS_DESPESA, CATEGORIAS_RECEITA } from '../lib/categorias';
import { formatarCentavos } from '../lib/dinheiro';
import { faixaPadrao, gerarResumoTexto, resumoRelatorio } from '../lib/relatorios';
import type { Transacao } from '../lib/tipos';

interface Propriedades {
  transacoes: readonly Transacao[];
  referencia: string;
}

type PeriodoRelatorio = 'este-mes' | 'mes-passado' | 'ultimos-3-meses' | 'personalizado';

const TODAS_CATEGORIAS = [...CATEGORIAS_DESPESA, ...CATEGORIAS_RECEITA];

export function Relatorios({ transacoes, referencia }: Propriedades) {
  const prefixo = useId();
  const [periodo, setPeriodo] = useState<PeriodoRelatorio>('este-mes');
  const [categoria, setCategoria] = useState<string>('todas');
  const [personalizadoDe, setPersonalizadoDe] = useState(`${referencia.slice(0, 7)}-01`);
  const [personalizadoAte, setPersonalizadoAte] = useState(referencia);

  const faixa = useMemo(() => {
    if (periodo === 'personalizado') {
      return { de: personalizadoDe, ate: personalizadoAte };
    }
    return faixaPadrao(periodo, referencia);
  }, [periodo, personalizadoDe, personalizadoAte, referencia]);

  const personalizadoInvalido = periodo === 'personalizado' && faixa.de > faixa.ate;

  const resumo = useMemo(
    () =>
      personalizadoInvalido
        ? null
        : resumoRelatorio(transacoes, { ...faixa, categoria }),
    [transacoes, faixa, categoria, personalizadoInvalido],
  );

  const textoResumo = useMemo(
    () =>
      personalizadoInvalido
        ? ''
        : gerarResumoTexto(transacoes, { ...faixa, categoria }),
    [transacoes, faixa, categoria, personalizadoInvalido],
  );

  const maiorEvolucao = useMemo(
    () =>
      Math.max(
        1,
        ...(resumo?.evolucao.flatMap((e) => [
          e.receitasCentavos,
          e.despesasCentavos,
        ]) ?? [1]),
      ),
    [resumo],
  );

  const maiorCategoria = resumo?.porCategoria[0]?.totalCentavos ?? 1;

  return (
    <section aria-label="Relatórios">
      <h1>Relatórios</h1>

      <div className="filtros">
        <div className="campo">
          <label htmlFor={`${prefixo}-periodo`}>Período</label>
          <select
            id={`${prefixo}-periodo`}
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value as PeriodoRelatorio)}
          >
            <option value="este-mes">Este mês</option>
            <option value="mes-passado">Mês passado</option>
            <option value="ultimos-3-meses">Últimos 3 meses</option>
            <option value="personalizado">Personalizado</option>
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
        {periodo === 'personalizado' && (
          <>
            <div className="campo">
              <label htmlFor={`${prefixo}-de`}>De</label>
              <input
                id={`${prefixo}-de`}
                type="date"
                value={personalizadoDe}
                onChange={(e) => setPersonalizadoDe(e.target.value)}
              />
            </div>
            <div className="campo">
              <label htmlFor={`${prefixo}-ate`}>Até</label>
              <input
                id={`${prefixo}-ate`}
                type="date"
                value={personalizadoAte}
                onChange={(e) => setPersonalizadoAte(e.target.value)}
              />
            </div>
          </>
        )}
      </div>

      {personalizadoInvalido ? (
        <p className="erro" role="alert">
          A data “De” precisa ser anterior ou igual à data “Até”.
        </p>
      ) : resumo === null ? null : (
        <>
          <div className="cartoes-resumo">
            <div className="cartao-resumo">
              <span className="resumo-rotulo">Receitas</span>
              <strong>{formatarCentavos(resumo.receitasCentavos)}</strong>
              <span className="resumo-detalhe">
                {resumo.quantidadeReceitas} registro(s)
              </span>
            </div>
            <div className="cartao-resumo">
              <span className="resumo-rotulo">Despesas</span>
              <strong>{formatarCentavos(resumo.despesasCentavos)}</strong>
              <span className="resumo-detalhe">
                {resumo.quantidadeDespesas} registro(s)
              </span>
            </div>
            <div className="cartao-resumo">
              <span className="resumo-rotulo">Saldo</span>
              <strong>{formatarCentavos(resumo.saldoCentavos)}</strong>
              <span className="resumo-detalhe">receitas − despesas</span>
            </div>
          </div>

          <h2>Gastos por categoria</h2>
          {resumo.porCategoria.length === 0 ? (
            <p className="vazio">Nenhuma despesa neste período.</p>
          ) : (
            <ul className="barras-categoria">
              {resumo.porCategoria.map((item) => (
                <li key={item.categoria}>
                  <span className="barra-categoria-rotulo">{item.categoria}</span>
                  <span
                    className="barra-categoria"
                    role="img"
                    aria-label={`${item.categoria}: ${formatarCentavos(item.totalCentavos)}`}
                  >
                    <span
                      className="barra-categoria-preenchimento"
                      style={{
                        width: `${Math.max(2, (item.totalCentavos / maiorCategoria) * 100)}%`,
                      }}
                    />
                  </span>
                  <span className="barra-categoria-valor">
                    {formatarCentavos(item.totalCentavos)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <h2>Evolução mês a mês</h2>
          {resumo.evolucao.length > 1 && (
            <svg
              className="grafico-evolucao"
              viewBox="0 0 340 190"
              role="img"
              aria-label="Gráfico de receitas e despesas por mês. Os valores estão na tabela abaixo."
            >
              {resumo.evolucao.map((item, indice) => {
                const grupoLargura = 340 / resumo.evolucao.length;
                const x = indice * grupoLargura + grupoLargura * 0.18;
                const larguraBarra = grupoLargura * 0.28;
                const alturaRec = (item.receitasCentavos / maiorEvolucao) * 110;
                const alturaDes = (item.despesasCentavos / maiorEvolucao) * 110;
                return (
                  <g key={item.mes}>
                    <rect
                      x={x}
                      y={150 - alturaRec}
                      width={larguraBarra}
                      height={alturaRec}
                      fill="#17613a"
                    >
                      <title>{`${item.rotulo} — receitas: ${formatarCentavos(item.receitasCentavos)}`}</title>
                    </rect>
                    <rect
                      x={x + larguraBarra + 4}
                      y={150 - alturaDes}
                      width={larguraBarra}
                      height={alturaDes}
                      fill="#8a4b00"
                    >
                      <title>{`${item.rotulo} — despesas: ${formatarCentavos(item.despesasCentavos)}`}</title>
                    </rect>
                    <text x={x + grupoLargura * 0.32} y={168} fontSize="11" textAnchor="middle">
                      {item.rotulo.slice(0, 3)}
                    </text>
                  </g>
                );
              })}
              <line x1="0" y1="150" x2="340" y2="150" stroke="#9aa79f" />
            </svg>
          )}
          <p className="legenda-grafico">
            Verde: receitas · Marrom: despesas (valores na tabela)
          </p>
          <div className="tabela-resumo-wrapper">
          <table className="tabela-resumo">
            <thead>
              <tr>
                <th scope="col">Mês</th>
                <th scope="col">Receitas</th>
                <th scope="col">Despesas</th>
                <th scope="col">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {resumo.evolucao.map((item) => (
                <tr key={item.mes}>
                  <th scope="row">{item.rotulo}</th>
                  <td>{formatarCentavos(item.receitasCentavos)}</td>
                  <td>{formatarCentavos(item.despesasCentavos)}</td>
                  <td>{formatarCentavos(item.saldoCentavos)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>

          <h2>Resumo em texto</h2>
          <p>{textoResumo}</p>
        </>
      )}
    </section>
  );
}
