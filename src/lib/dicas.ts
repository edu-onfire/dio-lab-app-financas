import { somarDias } from './datas';
import { formatarCentavos, nomeDoMes } from './dinheiro';
import { inicioDaSemana, progressoLimite } from './metas';
import type { Meta, Transacao } from './tipos';

export interface Dica {
  /** Chave estável: regra + contexto (categoria/meta/nível). */
  chave: string;
  regra: number;
  texto: string;
  acao: string;
}

export interface UltimaDica {
  chave: string;
  data: string;
  semanaInicio: string;
}

function somar(transacoes: readonly Transacao[], filtro: (t: Transacao) => boolean): number {
  return transacoes
    .filter(filtro)
    .reduce((soma, t) => soma + t.valorCentavos, 0);
}

function mesmoMes(data: string, referencia: string): boolean {
  return data.slice(0, 7) === referencia.slice(0, 7);
}

/** Regra 1: categoria subiu ≥20% e ≥R$ 30 vs. mesmo período do mês anterior. */
function dicaCategoriaSubiu(
  transacoes: readonly Transacao[],
  referencia: string,
): Dica | null {
  const [ano, mes, diaRef] = referencia.split('-').map(Number) as [number, number, number];
  const mesAtual = referencia.slice(0, 7);
  const mesAntNum = mes === 1 ? 12 : mes - 1;
  const anoAnt = mes === 1 ? ano - 1 : ano;
  const pad = (n: number) => String(n).padStart(2, '0');
  const inicioAtual = `${mesAtual}-01`;
  const inicioAnterior = `${anoAnt}-${pad(mesAntNum)}-01`;
  const fimAnterior = `${anoAnt}-${pad(mesAntNum)}-${pad(diaRef)}`;

  const categorias = [
    ...new Set(transacoes.filter((t) => t.tipo === 'despesa').map((t) => t.categoria)),
  ];

  let melhor: Dica | null = null;
  let maiorDiferenca = 0;
  for (const categoria of categorias) {
    const atual = somar(
      transacoes,
      (t) =>
        t.tipo === 'despesa' &&
        t.categoria === categoria &&
        t.data >= inicioAtual &&
        t.data <= referencia,
    );
    const anterior = somar(
      transacoes,
      (t) =>
        t.tipo === 'despesa' &&
        t.categoria === categoria &&
        t.data >= inicioAnterior &&
        t.data <= fimAnterior,
    );
    if (anterior <= 0) continue;
    const diferenca = atual - anterior;
    const percentual = (diferenca / anterior) * 100;
    if (percentual >= 20 && diferenca >= 3000 && diferenca > maiorDiferenca) {
      maiorDiferenca = diferenca;
      melhor = {
        chave: `categoria-subiu:${categoria}`,
        regra: 1,
        texto: `Em ${categoria}, você gastou ${formatarCentavos(atual)} até agora neste mês, contra ${formatarCentavos(anterior)} no mesmo período do mês passado: ${formatarCentavos(diferenca)} a mais (${percentual.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%).`,
        acao: `Se quiser, anote antes de comprar em ${categoria} nesta semana e veja se a diferença diminui.`,
      };
    }
  }
  return melhor;
}

/** Regra 2: limite de meta chegou a 80% ou 100%. */
function dicaLimiteMeta(
  metas: readonly Meta[],
  transacoes: readonly Transacao[],
  referencia: string,
): Dica | null {
  for (const meta of metas) {
    if (meta.tipo !== 'limite') continue;
    const { gastoCentavos, percentual, nivel } = progressoLimite(meta, transacoes, referencia);
    if (nivel === 'estourado') {
      return {
        chave: `limite:${meta.id}:100`,
        regra: 2,
        texto: `A meta “${meta.nome}” estourou: ${formatarCentavos(gastoCentavos)} gastos de ${formatarCentavos(meta.valorAlvoCentavos)} em ${meta.categoria} neste mês (100% ou mais).`,
        acao: 'Se quiser, ajuste o limite em Metas ou segure novas compras dessa categoria até o mês virar.',
      };
    }
    if (nivel === 'atencao') {
      return {
        chave: `limite:${meta.id}:80`,
        regra: 2,
        texto: `A meta “${meta.nome}” chegou a ${percentual.toLocaleString('pt-BR')}%: ${formatarCentavos(gastoCentavos)} de ${formatarCentavos(meta.valorAlvoCentavos)} em ${meta.categoria} neste mês.`,
        acao: 'Faltam ' + formatarCentavos(meta.valorAlvoCentavos - gastoCentavos) + ' até o limite — vale priorizar só o essencial nessa categoria.',
      };
    }
  }
  return null;
}

/** Regra 3: categoria (exceto Moradia) > 35% das despesas do mês, com ≥5 despesas no mês. */
function dicaConcentracao(
  transacoes: readonly Transacao[],
  referencia: string,
): Dica | null {
  const despesasMes = transacoes.filter(
    (t) => t.tipo === 'despesa' && mesmoMes(t.data, referencia),
  );
  if (despesasMes.length < 5) return null;
  const total = despesasMes.reduce((soma, t) => soma + t.valorCentavos, 0);
  if (total <= 0) return null;

  const porCategoria = new Map<string, number>();
  for (const t of despesasMes) {
    porCategoria.set(t.categoria, (porCategoria.get(t.categoria) ?? 0) + t.valorCentavos);
  }

  let melhor: { categoria: string; valor: number; parcela: number } | null = null;
  for (const [categoria, valor] of porCategoria) {
    if (categoria === 'Moradia') continue;
    const parcela = (valor / total) * 100;
    if (parcela > 35 && (!melhor || parcela > melhor.parcela)) {
      melhor = { categoria, valor, parcela };
    }
  }
  if (!melhor) return null;

  return {
    chave: `concentracao:${melhor.categoria}`,
    regra: 3,
    texto: `${melhor.categoria} concentrou ${melhor.parcela.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}% das suas despesas em ${nomeDoMes(referencia)} (${formatarCentavos(melhor.valor)} de ${formatarCentavos(total)}).`,
    acao: `Se fizer sentido, escolha um item dessa categoria para reduzir ou adiar nesta semana.`,
  };
}

/** Regra 4: ≥5 despesas de até R$ 20 nos últimos 7 dias (mostra a soma). */
function dicaComprasPequenas(
  transacoes: readonly Transacao[],
  referencia: string,
): Dica | null {
  const inicio = somarDias(referencia, -6);
  const pequenas = transacoes.filter(
    (t) =>
      t.tipo === 'despesa' &&
      t.valorCentavos <= 2000 &&
      t.data >= inicio &&
      t.data <= referencia,
  );
  if (pequenas.length < 5) return null;
  const soma = pequenas.reduce((acc, t) => acc + t.valorCentavos, 0);
  return {
    chave: 'compras-pequenas',
    regra: 4,
    texto: `Nos últimos 7 dias houve ${pequenas.length} despesas pequenas de até R$ 20, que somaram ${formatarCentavos(soma)}.`,
    acao: 'Se quiser, experimente anotar uma delas antes de pagar e perceber se era mesmo necessária.',
  };
}

/** Regra 5: despesas do mês superam as receitas registradas (ao menos uma receita). */
function dicaSaldoMes(
  transacoes: readonly Transacao[],
  referencia: string,
): Dica | null {
  const receitas = transacoes.filter(
    (t) => t.tipo === 'receita' && mesmoMes(t.data, referencia),
  );
  if (receitas.length === 0) return null;
  const somaReceitas = receitas.reduce((acc, t) => acc + t.valorCentavos, 0);
  const somaDespesas = somar(
    transacoes,
    (t) => t.tipo === 'despesa' && mesmoMes(t.data, referencia),
  );
  if (somaDespesas <= somaReceitas) return null;
  return {
    chave: 'saldo-negativo-mes',
    regra: 5,
    texto: `Em ${nomeDoMes(referencia)}, suas despesas somam ${formatarCentavos(somaDespesas)} e as receitas registradas, ${formatarCentavos(somaReceitas)} — uma diferença de ${formatarCentavos(somaDespesas - somaReceitas)}.`,
    acao: 'Pode ser só uma questão de registro; se tudo já está lançado, escolha uma categoria para conter até o fim do mês.',
  };
}

/** Todas as dicas candidatas hoje, em ordem de prioridade (limite e saldo primeiro). */
export function gerarDicas(
  transacoes: readonly Transacao[],
  metas: readonly Meta[],
  referencia: string,
): Dica[] {
  const candidatas: (Dica | null)[] = [
    dicaLimiteMeta(metas, transacoes, referencia),
    dicaSaldoMes(transacoes, referencia),
    dicaCategoriaSubiu(transacoes, referencia),
    dicaConcentracao(transacoes, referencia),
    dicaComprasPequenas(transacoes, referencia),
  ];
  return candidatas.filter((d): d is Dica => d !== null);
}

/**
 * Escolhe a dica do dia: no máximo uma por dia e nunca a mesma dica na
 * mesma semana. Sem candidata nova, retorna null (nada é inventado).
 */
export function escolherDicaDoDia(
  candidatas: readonly Dica[],
  ultima: UltimaDica | null,
  referencia: string,
): Dica | null {
  if (candidatas.length === 0) return null;
  if (ultima?.data === referencia) return null;
  const semana = inicioDaSemana(referencia);
  for (const dica of candidatas) {
    if (ultima && ultima.chave === dica.chave && ultima.semanaInicio === semana) {
      continue;
    }
    return dica;
  }
  return null;
}
