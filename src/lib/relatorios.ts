import { somarDias } from './datas';
import { formatarCentavos, formatarData, nomeDoMes } from './dinheiro';
import type { Transacao } from './tipos';

export interface FiltroRelatorio {
  de: string;
  ate: string;
  /** Categoria específica ou 'todas'. */
  categoria: string;
}

export interface TotalCategoria {
  categoria: string;
  totalCentavos: number;
}

export interface EvolucaoMensal {
  mes: string;
  rotulo: string;
  receitasCentavos: number;
  despesasCentavos: number;
  saldoCentavos: number;
}

export interface ResumoRelatorio {
  receitasCentavos: number;
  despesasCentavos: number;
  saldoCentavos: number;
  porCategoria: TotalCategoria[];
  evolucao: EvolucaoMensal[];
  quantidadeDespesas: number;
  quantidadeReceitas: number;
}

function noFiltro(t: Transacao, filtro: FiltroRelatorio): boolean {
  return (
    t.data >= filtro.de &&
    t.data <= filtro.ate &&
    (filtro.categoria === 'todas' || t.categoria === filtro.categoria)
  );
}

function mesesEntre(de: string, ate: string): string[] {
  const meses: string[] = [];
  let atual = de.slice(0, 7);
  const fim = ate.slice(0, 7);
  while (atual <= fim) {
    meses.push(atual);
    const [ano, mes] = atual.split('-').map(Number) as [number, number, number];
    const proximoMes = mes === 12 ? 1 : mes + 1;
    const proximoAno = mes === 12 ? ano + 1 : ano;
    atual = `${proximoAno}-${String(proximoMes).padStart(2, '0')}`;
  }
  return meses;
}

/**
 * Totais do período. Aportes nunca contam como despesa nem receita.
 * Com filtro por categoria, totais e evolução consideram só essa categoria.
 */
export function resumoRelatorio(
  transacoes: readonly Transacao[],
  filtro: FiltroRelatorio,
): ResumoRelatorio {
  const selecionadas = transacoes.filter((t) => noFiltro(t, filtro) && t.tipo !== 'aporte');
  const receitas = selecionadas.filter((t) => t.tipo === 'receita');
  const despesas = selecionadas.filter((t) => t.tipo === 'despesa');

  const receitasCentavos = receitas.reduce((soma, t) => soma + t.valorCentavos, 0);
  const despesasCentavos = despesas.reduce((soma, t) => soma + t.valorCentavos, 0);

  const mapaCategorias = new Map<string, number>();
  for (const t of despesas) {
    mapaCategorias.set(t.categoria, (mapaCategorias.get(t.categoria) ?? 0) + t.valorCentavos);
  }
  const porCategoria = [...mapaCategorias.entries()]
    .map(([categoria, totalCentavos]) => ({ categoria, totalCentavos }))
    .sort((a, b) => b.totalCentavos - a.totalCentavos);

  const evolucao = mesesEntre(filtro.de, filtro.ate).map((mes) => {
    const rec = receitas
      .filter((t) => t.data.startsWith(mes))
      .reduce((soma, t) => soma + t.valorCentavos, 0);
    const des = despesas
      .filter((t) => t.data.startsWith(mes))
      .reduce((soma, t) => soma + t.valorCentavos, 0);
    return {
      mes,
      rotulo: `${nomeDoMes(`${mes}-01`)}/${mes.slice(0, 4)}`,
      receitasCentavos: rec,
      despesasCentavos: des,
      saldoCentavos: rec - des,
    };
  });

  return {
    receitasCentavos,
    despesasCentavos,
    saldoCentavos: receitasCentavos - despesasCentavos,
    porCategoria,
    evolucao,
    quantidadeDespesas: despesas.length,
    quantidadeReceitas: receitas.length,
  };
}

function diferencaDias(deISO: string, ateISO: string): number {
  const ms = Date.parse(`${ateISO}T12:00:00Z`) - Date.parse(`${deISO}T12:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/** Resumo em texto do período, comparando com o período anterior de mesma duração. */
export function gerarResumoTexto(
  transacoes: readonly Transacao[],
  filtro: FiltroRelatorio,
): string {
  const atual = resumoRelatorio(transacoes, filtro);
  const duracao = diferencaDias(filtro.de, filtro.ate);
  const fimAnterior = somarDias(filtro.de, -1);
  const inicioAnterior = somarDias(fimAnterior, -duracao);
  const anterior = resumoRelatorio(transacoes, {
    de: inicioAnterior,
    ate: fimAnterior,
    categoria: filtro.categoria,
  });

  const onde = filtro.categoria === 'todas' ? '' : ` em ${filtro.categoria}`;
  const partes = [
    `De ${formatarData(filtro.de)} a ${formatarData(filtro.ate)}: receitas de ${formatarCentavos(atual.receitasCentavos)}, despesas de ${formatarCentavos(atual.despesasCentavos)}${onde} e saldo de ${formatarCentavos(atual.saldoCentavos)}.`,
  ];

  if (atual.porCategoria[0]) {
    partes.push(
      `A maior categoria de despesa foi ${atual.porCategoria[0].categoria}, com ${formatarCentavos(atual.porCategoria[0].totalCentavos)}.`,
    );
  }

  if (anterior.despesasCentavos > 0 && atual.despesasCentavos > 0) {
    const diferenca = atual.despesasCentavos - anterior.despesasCentavos;
    const percentual = Math.abs((diferenca / anterior.despesasCentavos) * 100).toLocaleString(
      'pt-BR',
      { maximumFractionDigits: 0 },
    );
    if (diferenca > 0) {
      partes.push(
        `Em relação ao período anterior, as despesas aumentaram ${formatarCentavos(diferenca)} (${percentual}%).`,
      );
    } else if (diferenca < 0) {
      partes.push(
        `Em relação ao período anterior, as despesas diminuíram ${formatarCentavos(-diferenca)} (${percentual}%).`,
      );
    } else {
      partes.push('Em relação ao período anterior, as despesas ficaram iguais.');
    }
  }

  return partes.join(' ');
}

/** Faixas padrão de período para a tela de Relatórios. */
export function faixaPadrao(
  periodo: 'este-mes' | 'mes-passado' | 'ultimos-3-meses',
  referencia: string,
): { de: string; ate: string } {
  const [ano, mes] = referencia.split('-').map(Number) as [number, number, number];
  const pad = (n: number) => String(n).padStart(2, '0');

  if (periodo === 'este-mes') {
    return { de: `${referencia.slice(0, 7)}-01`, ate: referencia };
  }
  if (periodo === 'mes-passado') {
    const mesAnt = mes === 1 ? 12 : mes - 1;
    const anoAnt = mes === 1 ? ano - 1 : ano;
    const ultimoDia = new Date(Date.UTC(anoAnt, mesAnt, 0)).getUTCDate();
    return {
      de: `${anoAnt}-${pad(mesAnt)}-01`,
      ate: `${anoAnt}-${pad(mesAnt)}-${pad(ultimoDia)}`,
    };
  }
  const mesInicio = mes - 2;
  const anoInicio = mesInicio < 1 ? ano - 1 : ano;
  const mesInicioStr = pad(mesInicio < 1 ? mesInicio + 12 : mesInicio);
  return { de: `${anoInicio}-${mesInicioStr}-01`, ate: referencia };
}
