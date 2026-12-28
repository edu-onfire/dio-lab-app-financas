/** Minúsculas, sem acentos e sem pontuação nas bordas — para comparar palavras. */
export function normalizarPalavra(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/^[.,;:!?'"()]+|[.,;:!?'"()]+$/g, '');
}

/** Texto inteiro normalizado (palavra por palavra), preservando os espaços. */
export function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

export interface Token {
  /** Como a pessoa escreveu (original, com acentos). */
  original: string;
  /** Versão normalizada, para comparar. */
  norm: string;
}

export function tokenizar(texto: string): Token[] {
  return texto
    .trim()
    .split(/\s+/)
    .filter((parte) => parte.length > 0)
    .map((original) => ({ original, norm: normalizarPalavra(original) }));
}
