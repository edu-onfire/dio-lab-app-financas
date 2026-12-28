const FORMATADOR = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/** 3250 → "R$ 32,50" */
export function formatarCentavos(centavos: number): string {
  return FORMATADOR.format(centavos / 100);
}

/** 3250 → "32,50" (para preencher campos de edição). */
export function centavosParaTexto(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** AAAA-MM-DD → "18/03/2026" */
export function formatarData(dataISO: string): string {
  const [ano, mes, dia] = dataISO.split('-');
  return `${dia}/${mes}/${ano}`;
}

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
] as const;

export function nomeDoMes(dataISO: string): string {
  const mes = Number(dataISO.slice(5, 7));
  return MESES[mes - 1] ?? '';
}
