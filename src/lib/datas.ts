import type { Token } from './normalizar';

export interface ResolucaoData {
  /** Data no formato AAAA-MM-DD (fuso local, sem toISOString). */
  data: string;
  /** Índices dos tokens usados para expressar a data (para removê-los da descrição). */
  indices: Set<number>;
}

const DIAS_POR_MES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function anoBissexto(ano: number): boolean {
  return (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
}

function diasNoMes(ano: number, mes: number): number {
  return mes === 2 && anoBissexto(ano) ? 29 : DIAS_POR_MES[mes - 1]!;
}

function formatar(ano: number, mes: number, dia: number): string {
  const a = String(ano).padStart(4, '0');
  const m = String(mes).padStart(2, '0');
  const d = String(dia).padStart(2, '0');
  return `${a}-${m}-${d}`;
}

/** Hoje no fuso local como AAAA-MM-DD (sem toISOString, que pode trocar o dia). */
export function hojeLocalISO(agora: Date = new Date()): string {
  return formatar(agora.getFullYear(), agora.getMonth() + 1, agora.getDate());
}

export function somarDias(dataISO: string, dias: number): string {
  const [ano, mes, dia] = dataISO.split('-').map(Number) as [number, number, number];
  let a = ano;
  let m = mes;
  let d = dia + dias;
  while (d > diasNoMes(a, m)) {
    d -= diasNoMes(a, m);
    m += 1;
    if (m > 12) {
      m = 1;
      a += 1;
    }
  }
  while (d < 1) {
    m -= 1;
    if (m < 1) {
      m = 12;
      a -= 1;
    }
    d += diasNoMes(a, m);
  }
  return formatar(a, m, d);
}

function diaDaSemana(dataISO: string): number {
  // 0 = domingo ... 6 = sábado, calculado em UTC para não depender do fuso.
  const [ano, mes, dia] = dataISO.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay();
}

const DIAS_SEMANA: Record<string, number> = {
  domingo: 0,
  segunda: 1,
  terca: 2,
  quarta: 3,
  quinta: 4,
  sexta: 5,
  sabado: 6,
};

const MESES: Record<string, number> = {
  janeiro: 1,
  fevereiro: 2,
  marco: 3,
  abril: 4,
  maio: 5,
  junho: 6,
  julho: 7,
  agosto: 8,
  setembro: 9,
  outubro: 10,
  novembro: 11,
  dezembro: 12,
};

export const PALAVRAS_DE_DATA = new Set([
  'hoje',
  'ontem',
  'anteontem',
  'dia',
  ...Object.keys(DIAS_SEMANA),
  'segunda-feira',
  'terca-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
]);

function resolverDiaDoMes(dia: number, referencia: string): string {
  const [ano, mes, diaRef] = referencia.split('-').map(Number) as [number, number, number];
  if (dia <= diaRef) {
    return formatar(ano, mes, Math.min(dia, diasNoMes(ano, mes)));
  }
  const mesAnt = mes === 1 ? 12 : mes - 1;
  const anoAnt = mes === 1 ? ano - 1 : ano;
  return formatar(anoAnt, mesAnt, Math.min(dia, diasNoMes(anoAnt, mesAnt)));
}

/**
 * Reconhece datas relativas e "dia N" nos tokens normalizados.
 * Sem data na frase, vale hoje (a data de referência).
 */
export function resolverData(tokens: Token[], referencia: string): ResolucaoData {
  const normas = tokens.map((t) => t.norm);
  const achou = (data: string, indices: number[]): ResolucaoData => ({
    data,
    indices: new Set(indices),
  });

  // Data explícita dd/mm ou dd/mm/aaaa
  for (let i = 0; i < normas.length; i += 1) {
    const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(normas[i]!);
    if (m) {
      const dia = Number(m[1]);
      const mes = Number(m[2]);
      const ano = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : Number(referencia.slice(0, 4));
      if (mes >= 1 && mes <= 12 && dia >= 1 && dia <= diasNoMes(ano, mes)) {
        return achou(formatar(ano, mes, dia), [i]);
      }
    }
  }

  // "dia 5" ou "5 de março"
  for (let i = 0; i < normas.length; i += 1) {
    if (normas[i] === 'dia' && /^\d{1,2}$/.test(normas[i + 1] ?? '')) {
      const dia = Number(normas[i + 1]);
      if (dia >= 1 && dia <= 31) return achou(resolverDiaDoMes(dia, referencia), [i, i + 1]);
    }
    if (
      /^\d{1,2}$/.test(normas[i] ?? '') &&
      normas[i + 1] === 'de' &&
      MESES[normas[i + 2] ?? ''] !== undefined
    ) {
      const dia = Number(normas[i]);
      const mes = MESES[normas[i + 2]!]!;
      const ano = Number(referencia.slice(0, 4));
      if (dia >= 1 && dia <= diasNoMes(ano, mes)) return achou(formatar(ano, mes, dia), [i, i + 1, i + 2]);
    }
  }

  // Hoje / ontem / anteontem
  for (let i = 0; i < normas.length; i += 1) {
    if (normas[i] === 'anteontem') return achou(somarDias(referencia, -2), [i]);
    if (normas[i] === 'ontem') return achou(somarDias(referencia, -1), [i]);
    if (normas[i] === 'hoje') return achou(referencia, [i]);
  }

  // Dias da semana: o mais recente que já passou (incluindo hoje)
  for (let i = 0; i < normas.length; i += 1) {
    const base = (normas[i] ?? '').split('-')[0] ?? '';
    const alvo = DIAS_SEMANA[base];
    if (alvo !== undefined) {
      const atual = diaDaSemana(referencia);
      const volta = (atual - alvo + 7) % 7;
      return achou(somarDias(referencia, -volta), [i]);
    }
  }

  return { data: referencia, indices: new Set() };
}
