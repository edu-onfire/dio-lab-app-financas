import { centavosParaTexto, formatarData } from './dinheiro';
import type { AssociacaoAprendida, Meta, Transacao } from './tipos';

export const FORMATO_BACKUP = 'sobra-backup';
export const VERSAO_BACKUP = 1;

export interface BackupSobra {
  formato: typeof FORMATO_BACKUP;
  versao: number;
  exportadoEm: string;
  transacoes: Transacao[];
  metas: Meta[];
  aprendidas: AssociacaoAprendida[];
}

export type ModoImportacao = 'juntar' | 'substituir';

export interface ResultadoValidacao {
  ok: boolean;
  backup?: BackupSobra;
  erros: string[];
}

export function criarBackup(
  transacoes: readonly Transacao[],
  metas: readonly Meta[],
  aprendidas: readonly AssociacaoAprendida[],
  agoraISO: string,
): BackupSobra {
  return {
    formato: FORMATO_BACKUP,
    versao: VERSAO_BACKUP,
    exportadoEm: agoraISO,
    transacoes: [...transacoes],
    metas: [...metas],
    aprendidas: [...aprendidas],
  };
}

export function serializarBackup(backup: BackupSobra): string {
  return JSON.stringify(backup, null, 2);
}

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function ehInteiroPositivo(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor > 0;
}

function ehTexto(valor: unknown): valor is string {
  return typeof valor === 'string';
}

function dataValida(valor: unknown): valor is string {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano, mes, dia] = valor.split('-').map(Number) as [number, number, number];
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia
  );
}

function dataHoraValida(valor: unknown): boolean {
  return typeof valor === 'string' && valor.length > 0 && !Number.isNaN(Date.parse(valor));
}

const TIPOS_TRANSACAO = new Set(['despesa', 'receita', 'aporte']);
const TIPOS_META = new Set(['limite', 'juntar']);

/**
 * Valida um backup inteiro antes de qualquer importação.
 * Se houver qualquer problema, nada é alterado.
 */
export function validarBackup(desconhecido: unknown): ResultadoValidacao {
  const erros: string[] = [];

  if (!ehRegistro(desconhecido)) {
    return { ok: false, erros: ['O arquivo não é um backup válido do sobra.'] };
  }
  if (desconhecido['formato'] !== FORMATO_BACKUP) {
    erros.push('Este arquivo não tem o formato de backup do sobra.');
  }
  if (desconhecido['versao'] !== VERSAO_BACKUP) {
    erros.push(`Versão de backup não suportada: ${String(desconhecido['versao'])}.`);
  }
  if (!dataHoraValida(desconhecido['exportadoEm'])) {
    erros.push('Data de exportação inválida.');
  }

  const transacoesBruto = desconhecido['transacoes'];
  const metasBruto = desconhecido['metas'];
  const aprendidasBruto = desconhecido['aprendidas'];
  if (!Array.isArray(transacoesBruto)) erros.push('A lista de transações está inválida.');
  if (!Array.isArray(metasBruto)) erros.push('A lista de metas está inválida.');
  if (!Array.isArray(aprendidasBruto)) erros.push('A lista de categorias aprendidas está inválida.');
  if (erros.length > 0) return { ok: false, erros };

  const transacoes = transacoesBruto as unknown[];
  const metas = metasBruto as unknown[];
  const aprendidas = aprendidasBruto as unknown[];

  const idsMetas = new Set<string>();
  metas.forEach((item, indice) => {
    const onde = `Meta ${indice + 1}`;
    if (!ehRegistro(item)) {
      erros.push(`${onde}: registro inválido.`);
      return;
    }
    if (!ehTexto(item['id']) || !item['id']) erros.push(`${onde}: id inválido.`);
    else if (idsMetas.has(item['id'])) erros.push(`${onde}: id duplicado.`);
    else idsMetas.add(item['id']);
    if (!TIPOS_META.has(String(item['tipo']))) erros.push(`${onde}: tipo inválido.`);
    if (!ehTexto(item['nome']) || !item['nome'].trim()) erros.push(`${onde}: nome inválido.`);
    if (!(ehTexto(item['categoria']) || item['categoria'] === null)) {
      erros.push(`${onde}: categoria inválida.`);
    }
    if (item['tipo'] === 'limite' && (!ehTexto(item['categoria']) || !item['categoria'].trim())) {
      erros.push(`${onde}: meta de limite precisa de uma categoria.`);
    }
    if (!ehInteiroPositivo(item['valorAlvoCentavos'])) {
      erros.push(`${onde}: valor inválido.`);
    }
    if (!(item['prazo'] === null || dataValida(item['prazo']))) {
      erros.push(`${onde}: prazo inválido.`);
    }
    if (!dataHoraValida(item['criadaEm'])) erros.push(`${onde}: data de criação inválida.`);
  });

  const idsTransacoes = new Set<string>();
  transacoes.forEach((item, indice) => {
    const onde = `Transação ${indice + 1}`;
    if (!ehRegistro(item)) {
      erros.push(`${onde}: registro inválido.`);
      return;
    }
    if (!ehTexto(item['id']) || !item['id']) erros.push(`${onde}: id inválido.`);
    else if (idsTransacoes.has(item['id'])) erros.push(`${onde}: id duplicado.`);
    else idsTransacoes.add(item['id']);
    if (!TIPOS_TRANSACAO.has(String(item['tipo']))) erros.push(`${onde}: tipo inválido.`);
    if (!ehInteiroPositivo(item['valorCentavos'])) {
      erros.push(`${onde}: valor deve ser inteiro positivo em centavos.`);
    }
    if (!ehTexto(item['categoria']) || !item['categoria'].trim()) {
      erros.push(`${onde}: categoria inválida.`);
    }
    if (!ehTexto(item['descricao'])) erros.push(`${onde}: descrição inválida.`);
    if (!dataValida(item['data'])) erros.push(`${onde}: data inválida.`);
    if (!(ehTexto(item['metaId']) || item['metaId'] === null)) {
      erros.push(`${onde}: meta vinculada inválida.`);
    } else if (ehTexto(item['metaId']) && !idsMetas.has(item['metaId'])) {
      erros.push(`${onde}: meta vinculada não está no backup.`);
    }
    if (!dataHoraValida(item['criadaEm']) || !dataHoraValida(item['atualizadaEm'])) {
      erros.push(`${onde}: data de registro inválida.`);
    }
  });

  const palavrasAprendidas = new Set<string>();
  aprendidas.forEach((item, indice) => {
    const onde = `Categoria aprendida ${indice + 1}`;
    if (!ehRegistro(item)) {
      erros.push(`${onde}: registro inválido.`);
      return;
    }
    if (!ehTexto(item['palavra']) || !item['palavra'].trim()) {
      erros.push(`${onde}: palavra inválida.`);
    } else if (palavrasAprendidas.has(item['palavra'])) {
      erros.push(`${onde}: palavra duplicada.`);
    } else {
      palavrasAprendidas.add(item['palavra']);
    }
    if (!ehTexto(item['categoria']) || !item['categoria'].trim()) {
      erros.push(`${onde}: categoria inválida.`);
    }
  });

  if (erros.length > 0) return { ok: false, erros };

  return {
    ok: true,
    backup: desconhecido as unknown as BackupSobra,
    erros: [],
  };
}

export function nomeArquivoBackup(dataISO: string): string {
  return `sobra-backup-${dataISO}.json`;
}

export function nomeArquivoCsv(dataISO: string): string {
  return `sobra-transacoes-${dataISO}.csv`;
}

/**
 * Neutraliza uma célula que uma planilha possa interpretar como fórmula:
 * se o texto (ignorando espaços iniciais) começa com = + - @, prefixa com '.
 */
export function neutralizarCelula(texto: string): string {
  const aparado = texto.replace(/^[\s]+/, '');
  if (/^[=+\-@]/.test(aparado)) return `'${texto}`;
  return texto;
}

function celulaCsv(texto: string): string {
  const seguro = neutralizarCelula(texto);
  if (/[;"\n\r]/.test(seguro)) {
    return `"${seguro.replace(/"/g, '""')}"`;
  }
  return seguro;
}

/** CSV em português (separador ;), pronto para planilhas, sem fórmulas acidentais. */
export function gerarCsv(transacoes: readonly Transacao[]): string {
  const linhas = ['Data;Descrição;Categoria;Tipo;Valor (R$)'];
  for (const t of transacoes) {
    linhas.push(
      [
        formatarData(t.data),
        celulaCsv(t.descricao),
        celulaCsv(t.categoria),
        celulaCsv(t.tipo),
        centavosParaTexto(t.valorCentavos),
      ].join(';'),
    );
  }
  return `\uFEFF${linhas.join('\r\n')}\r\n`;
}
