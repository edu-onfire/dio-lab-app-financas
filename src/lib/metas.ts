import { somarDias } from './datas';
import { formatarCentavos, formatarData, nomeDoMes } from './dinheiro';
import type { Meta, Transacao } from './tipos';

export type NivelLimite = 'ok' | 'atencao' | 'estourado';

export interface ProgressoLimite {
  gastoCentavos: number;
  percentual: number;
  nivel: NivelLimite;
}

export interface ProgressoJuntar {
  juntadoCentavos: number;
  percentual: number;
  faltaCentavos: number;
  /** Dias até o prazo (negativo = prazo já passou); null quando não há prazo. */
  diasParaPrazo: number | null;
}

function diferencaDias(deISO: string, ateISO: string): number {
  const msPorDia = 86_400_000;
  const de = Date.parse(`${deISO}T12:00:00Z`);
  const ate = Date.parse(`${ateISO}T12:00:00Z`);
  return Math.round((ate - de) / msPorDia);
}

/** Gasto do mês de referência na categoria da meta de limite. */
export function progressoLimite(
  meta: Meta,
  transacoes: readonly Transacao[],
  referencia: string,
): ProgressoLimite {
  const mes = referencia.slice(0, 7);
  const gasto = transacoes
    .filter((t) => t.tipo === 'despesa' && t.categoria === meta.categoria && t.data.startsWith(mes))
    .reduce((soma, t) => soma + t.valorCentavos, 0);
  const percentual =
    meta.valorAlvoCentavos > 0 ? Math.round((gasto / meta.valorAlvoCentavos) * 1000) / 10 : 0;
  const nivel: NivelLimite = percentual >= 100 ? 'estourado' : percentual >= 80 ? 'atencao' : 'ok';
  return { gastoCentavos: gasto, percentual, nivel };
}

/** Total de aportes ligados à meta de "juntar dinheiro". Aporte não é despesa. */
export function progressoJuntar(
  meta: Meta,
  transacoes: readonly Transacao[],
  referencia: string,
): ProgressoJuntar {
  const juntado = transacoes
    .filter((t) => t.tipo === 'aporte' && t.metaId === meta.id)
    .reduce((soma, t) => soma + t.valorCentavos, 0);
  const percentual =
    meta.valorAlvoCentavos > 0 ? Math.round((juntado / meta.valorAlvoCentavos) * 1000) / 10 : 0;
  return {
    juntadoCentavos: juntado,
    percentual,
    faltaCentavos: Math.max(0, meta.valorAlvoCentavos - juntado),
    diasParaPrazo: meta.prazo ? diferencaDias(referencia, meta.prazo) : null,
  };
}

/** Percentual inteiro e limitado a 0–100, para a barra de progresso. */
export function percentualParaBarra(percentual: number): number {
  return Math.max(0, Math.min(100, Math.round(percentual)));
}

export function textoPrazo(prazoISO: string, referencia: string): string {
  const dias = diferencaDias(referencia, prazoISO);
  if (dias > 1) return `prazo em ${dias} dias (${formatarData(prazoISO)})`;
  if (dias === 1) return `prazo amanhã (${formatarData(prazoISO)})`;
  if (dias === 0) return `prazo hoje (${formatarData(prazoISO)})`;
  if (dias === -1) return `prazo passou ontem (${formatarData(prazoISO)})`;
  return `prazo passou há ${-dias} dias (${formatarData(prazoISO)})`;
}

/** Resumo em texto da situação de uma meta (usado no chat e na tela Metas). */
export function situacaoMetaTexto(
  meta: Meta,
  transacoes: readonly Transacao[],
  referencia: string,
): string {
  if (meta.tipo === 'limite') {
    const { gastoCentavos, percentual, nivel } = progressoLimite(meta, transacoes, referencia);
    const base = `A meta “${meta.nome}” (limite de ${meta.categoria} em ${nomeDoMes(referencia)}): você gastou ${formatarCentavos(gastoCentavos)} de ${formatarCentavos(meta.valorAlvoCentavos)} (${percentual.toLocaleString('pt-BR')}%).`;
    if (nivel === 'estourado') {
      return `${base} O limite de 100% já foi atingido — faltam ${formatarCentavos(Math.max(0, gastoCentavos - meta.valorAlvoCentavos))} acima do limite.`;
    }
    if (nivel === 'atencao') {
      return `${base} Você já passou de 80% do limite.`;
    }
    return base;
  }

  const { juntadoCentavos, percentual, faltaCentavos, diasParaPrazo } = progressoJuntar(
    meta,
    transacoes,
    referencia,
  );
  const partes = [
    `A meta “${meta.nome}”: você juntou ${formatarCentavos(juntadoCentavos)} de ${formatarCentavos(meta.valorAlvoCentavos)} (${percentual.toLocaleString('pt-BR')}%).`,
  ];
  if (faltaCentavos > 0) {
    partes.push(`Faltam ${formatarCentavos(faltaCentavos)}.`);
  } else {
    partes.push('Meta atingida!');
  }
  if (meta.prazo && diasParaPrazo !== null) {
    partes.push(`O ${textoPrazo(meta.prazo, referencia)}.`);
  }
  return partes.join(' ');
}

/** Início da semana (segunda-feira) de uma data — chave para não repetir dica. */
export function inicioDaSemana(dataISO: string): string {
  const [ano, mes, dia] = dataISO.split('-').map(Number) as [number, number, number];
  const diaSemana = new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay(); // 0 dom … 6 sáb
  const voltar = diaSemana === 0 ? 6 : diaSemana - 1;
  return somarDias(dataISO, -voltar);
}
