import { classificarCategoria } from './categorias';
import type { CategoriasAprendidas, OrigemCategoria, TipoTransacao } from './categorias';
import { PALAVRAS_DE_DATA, resolverData } from './datas';
import { normalizarPalavra, normalizarTexto, tokenizar } from './normalizar';
import type { Token } from './normalizar';

export const EXEMPLOS_NAO_ENTENDIDO = [
  'gastei 32,50 no almoço ontem',
  'recebi 2500 de salário',
] as const;

export type PeriodoPergunta =
  | 'hoje'
  | 'ontem'
  | 'este-mes'
  | 'mes-passado'
  | 'ultimos-3-meses';

export type ResultadoInterpretacao =
  | {
      kind: 'transacao';
      tipo: TipoTransacao;
      valorCentavos: number;
      categoria: string;
      categoriaOrigem: OrigemCategoria;
      descricao: string;
      data: string;
    }
  | {
      kind: 'aporte';
      valorCentavos: number;
      metaNome: string;
      descricao: string;
      data: string;
    }
  | {
      kind: 'pergunta';
      metrica: 'gasto' | 'receita' | 'saldo' | 'meta';
      categoria?: string;
      metaNome?: string;
      periodo: PeriodoPergunta;
    }
  | {
      kind: 'faltando';
      campo: 'valor' | 'descricao' | 'meta';
      tipo?: TipoTransacao;
      valorCentavos?: number;
      descricao?: string;
      categoria?: string;
      categoriaOrigem?: OrigemCategoria;
      metaNome?: string;
      data?: string;
    }
  | {
      kind: 'varios-valores';
      /** Trecho de cada gasto, para pedir um de cada vez. Nada é registrado ainda. */
      trechos: string[];
    }
  | { kind: 'negado' }
  | { kind: 'nao-entendido'; exemplos: readonly string[] };

export interface OpcoesInterpretacao {
  /** Associações palavra → categoria aprendidas com correções da pessoa. */
  categoriasAprendidas?: CategoriasAprendidas;
}

const VERBOS_DESPESA = new Set([
  'gastei', 'gastou', 'gasto', 'paguei', 'pagou', 'comprei', 'comprou',
  'custou', 'custa', 'deu', 'ficou', 'fiz', 'fez', 'mandei', 'transferi',
]);
const VERBOS_RECEITA = new Set([
  'recebi', 'recebeu', 'receber', 'ganhei', 'ganhou', 'entrou', 'caiu',
]);
const VERBOS_APORTE = new Set([
  'guardei', 'guarde', 'guarda', 'guardando', 'aportei', 'aportar',
  'depositei', 'depositar', 'coloquei', 'colocar', 'juntei', 'juntar',
  'economizei', 'separei',
]);
const SUFIXOS_VALOR = new Set(['mil', 'k', 'reais', 'real', 'conto', 'contos', 'pila', 'pilas']);
const PREPOSICOES = new Set([
  'de', 'do', 'da', 'dos', 'das', 'no', 'na', 'nos', 'nas', 'em', 'com',
  'para', 'pra', 'por', 'pelo', 'pela', 'ao', 'a', 'o', 'e',
]);

interface ValorEncontrado {
  centavos: number;
  indices: number[];
}

/** Converte o número (com mil/milhar e decimais) para centavos inteiros. */
export function valorParaCentavos(numero: string, multiplicadorMil: boolean): number | null {
  const limpo = numero.trim();
  if (!/^\d+(?:[.,]\d+)*$/.test(limpo)) return null;

  const temVirgula = limpo.includes(',');
  const temPonto = limpo.includes('.');
  let inteiro: string;
  let fracao = '';

  if (temVirgula) {
    // 1.200,00 ou 32,50 — ponto é milhar, vírgula é decimal.
    const partes = limpo.split(',');
    fracao = partes.pop() ?? '';
    inteiro = partes.join('').replace(/\./g, '');
  } else if (temPonto) {
    const partes = limpo.split('.');
    const ultimo = partes[partes.length - 1] ?? '';
    if (partes.length === 2 && ultimo.length !== 3) {
      // 150.75 — ponto é decimal.
      inteiro = partes[0]!;
      fracao = ultimo;
    } else {
      // 1.200 — ponto é milhar.
      inteiro = partes.join('');
    }
  } else {
    inteiro = limpo;
  }

  if (!/^\d+$/.test(inteiro)) return null;
  let centavos = Number(inteiro) * 100;
  if (fracao) {
    const doisDigitos = (fracao + '00').slice(0, 2);
    centavos += Number(doisDigitos);
    if (fracao.length > 2 && Number(fracao[2]) >= 5) centavos += 1;
  }
  if (multiplicadorMil) centavos *= 1000;
  return centavos;
}

function numeroDoToken(norm: string): { numero: string; comR: boolean } | null {
  const m = /^(r\$)?(\d+(?:[.,]\d+)*)$/.exec(norm);
  if (!m) return null;
  return { numero: m[2]!, comR: m[1] !== undefined };
}

/** Encontra candidatos a valor em uma sequência de tokens. */
function encontrarValores(tokens: Token[]): ValorEncontrado[] {
  const norms = tokens.map((t) => t.norm);
  const valores: ValorEncontrado[] = [];

  for (let i = 0; i < tokens.length; i += 1) {
    let comR = false;
    let numeroInfo = numeroDoToken(norms[i] ?? '');
    let inicio = i;
    if (norms[i] === 'r$' && numeroDoToken(norms[i + 1] ?? '')) {
      comR = true;
      numeroInfo = numeroDoToken(norms[i + 1] ?? '');
      inicio = i;
      i += 1;
    }
    if (!numeroInfo) continue;
    if (numeroInfo.comR) comR = true;

    const prox = norms[i + 1] ?? '';
    const sufMil = prox === 'mil' || prox === 'k';
    const sufValor = SUFIXOS_VALOR.has(prox);
    const centavos = valorParaCentavos(numeroInfo.numero, sufMil);
    if (centavos === null || centavos <= 0) continue;
    const fim = i + (sufValor ? 1 : 0);

    const explicito = comR || sufValor;
    const anterior = norms[inicio - 1] ?? '';
    const seguinte = norms[fim + 1] ?? '';
    const proximoEhData = PALAVRAS_DE_DATA.has(seguinte) || seguinte === 'dia';
    const proximoEhPreposicao = PREPOSICOES.has(seguinte);
    const ehUltimo = fim >= tokens.length - 1;

    // Guarda de quantidade: "2 pizzas por 80 reais" — o 2 é contagem, não dinheiro,
    // quando existe outro valor explícito adiante e o número é seguido de substantivo.
    const outroExplicitoAdiante = tokens
      .slice(fim + 1)
      .some((t, idx, arr) => {
        const n = numeroDoToken(t.norm);
        const proxArr = arr[idx + 1]?.norm ?? '';
        return n !== null && (n.comR || SUFIXOS_VALOR.has(proxArr) || t.norm === 'r$');
      });
    const ehQuantidade =
      !explicito &&
      !proximoEhData &&
      !proximoEhPreposicao &&
      seguinte !== 'e' &&
      !ehUltimo &&
      outroExplicitoAdiante;
    if (ehQuantidade) continue;

    const contextoEhValor =
      VERBOS_DESPESA.has(anterior) ||
      VERBOS_RECEITA.has(anterior) ||
      VERBOS_APORTE.has(anterior) ||
      anterior === 'por' ||
      anterior === 'de' ||
      anterior === 'pix' ||
      proximoEhData ||
      seguinte === 'e' ||
      ehUltimo;

    if (explicito || contextoEhValor) {
      const indices = [];
      for (let k = inicio; k <= fim; k += 1) indices.push(k);
      valores.push({ centavos, indices });
    }
  }

  return valores;
}

/** Divide pelos "e"/vírgulas que separam cláusulas e curva cada trecho com valor. */
function trechosPorClausula(tokens: Token[]): Token[][] {
  const trechos: Token[][] = [];
  let atual: Token[] = [];
  for (const token of tokens) {
    if (token.norm === 'e' || token.original.endsWith(',') || token.original.endsWith(';')) {
      trechos.push(atual);
      atual = [];
      if (token.norm === 'e') continue;
    }
    atual.push(token);
  }
  trechos.push(atual);
  return trechos.filter((t) => t.length > 0);
}

const PALAVRAS_REMOVER_DESCRICAO = new Set([
  ...VERBOS_DESPESA,
  ...VERBOS_RECEITA,
  ...VERBOS_APORTE,
  'foi', 'ser', 'para', 'pra', 'de', 'do', 'da', 'dos', 'das', 'no', 'na',
  'nos', 'nas', 'em', 'com', 'por', 'pelo', 'pela', 'e', 'o', 'a', 'os',
  'as', 'um', 'uma', 'uns', 'umas', 'meu', 'minha', 'seu', 'sua', 'r$', 'é',
]);

function limparDescricao(tokens: Token[], remover: Set<number>): string {
  const partes: string[] = [];
  tokens.forEach((token, indice) => {
    if (remover.has(indice)) return;
    if (PALAVRAS_REMOVER_DESCRICAO.has(token.norm)) return;
    const limpo = token.original.replace(/^[.,;:!?'"()]+|[.,;:!?'"()]+$/g, '');
    if (limpo) partes.push(limpo);
  });
  return partes.join(' ').trim();
}

function periodoDaPergunta(normalizado: string): PeriodoPergunta {
  if (/ultimos 3 meses|ultimo trimestre/.test(normalizado)) return 'ultimos-3-meses';
  if (/mes passado/.test(normalizado)) return 'mes-passado';
  if (/\bontem\b/.test(normalizado)) return 'ontem';
  return 'este-mes';
}

/**
 * Interpreta uma frase em linguagem natural.
 * `referencia` é a data de hoje no formato AAAA-MM-DD, para testes estáveis.
 */
export function interpretarFrase(
  textoOriginal: string,
  referencia: string,
  opcoes: OpcoesInterpretacao = {},
): ResultadoInterpretacao {
  const tokens = tokenizar(textoOriginal);
  if (tokens.length === 0) {
    return { kind: 'nao-entendido', exemplos: EXEMPLOS_NAO_ENTENDIDO };
  }
  const norms = tokens.map((t) => t.norm);
  const textoNorm = normalizarTexto(textoOriginal);
  const aprendidas = opcoes.categoriasAprendidas ?? {};

  // Negação explícita: não registra nada.
  const temNegacao = norms.some((n) => n === 'nao' || n === 'nunca');
  const temVerboTransacao =
    norms.some((n) => VERBOS_DESPESA.has(n) || VERBOS_RECEITA.has(n)) || encontrarValores(tokens).length > 0;
  if (temNegacao && temVerboTransacao) {
    return { kind: 'negado' };
  }

  // Pergunta sobre a situação de uma meta: "como está a meta da viagem?".
  const indiceMeta = norms.indexOf('meta');
  if (indiceMeta >= 0 && norms[0] !== 'guardei' && norms[0] !== 'depositei') {
    const depois = tokens
      .slice(indiceMeta + 1)
      .filter((t) => !PALAVRAS_DE_DATA.has(t.norm));
    const partes: string[] = [];
    let pulandoArtigos = true;
    for (const token of depois) {
      if (pulandoArtigos && ['da', 'do', 'de', 'a', 'o', 'as', 'os', 'minha', 'meu', 'para', 'pra'].includes(token.norm)) {
        continue;
      }
      pulandoArtigos = false;
      const limpo = token.original.replace(/^[.,;:!?]+|[.,;:!?]+$/g, '');
      if (limpo) partes.push(limpo);
    }
    const metaNome = partes.join(' ').trim().toLowerCase();
    const ehPerguntaMeta =
      ['como', 'qual', 'quanto', 'quanta'].includes(norms[0] ?? '') ||
      norms.includes('progresso') ||
      norms.includes('falta') ||
      norms.includes('faltando');
    if (ehPerguntaMeta) {
      return {
        kind: 'pergunta',
        metrica: 'meta',
        metaNome: metaNome || undefined,
        periodo: periodoDaPergunta(textoNorm),
      };
    }
  }

  // Pergunta sobre gasto/receita/saldo: responde, não registra.
  const primeira = norms[0] ?? '';
  const ehPergunta =
    (primeira === 'quanto' || primeira === 'quanta' || primeira === 'qual' || primeira === 'quais') &&
    norms.some((n) => VERBOS_DESPESA.has(n) || VERBOS_RECEITA.has(n) || n === 'saldo' || n === 'gastei' || n === 'recebi');
  if (ehPergunta) {
    const metrica: 'saldo' | 'receita' | 'gasto' = norms.includes('saldo')
      ? 'saldo'
      : norms.some((n) => VERBOS_RECEITA.has(n) || n === 'ganhei')
        ? 'receita'
        : 'gasto';
    const tipoPergunta: TipoTransacao = metrica === 'receita' ? 'receita' : 'despesa';
    const { categoria, origem } = classificarCategoria(textoOriginal, tipoPergunta, aprendidas);
    return {
      kind: 'pergunta',
      metrica,
      categoria: origem === 'padrao' ? undefined : categoria,
      periodo: periodoDaPergunta(textoNorm),
    };
  }

  // Dois ou mais valores em cláusulas separadas: pedir um de cada vez.
  const trechos = trechosPorClausula(tokens);
  if (trechos.length > 1) {
    const comValor = trechos.filter((trecho) => encontrarValores(trecho).length > 0);
    if (comValor.length > 1) {
      return {
        kind: 'varios-valores',
        trechos: comValor.map((trecho) => trecho.map((t) => t.original).join(' ')),
      };
    }
  }

  const valores = encontrarValores(tokens);
  const { data, indices: indicesData } = resolverData(tokens, referencia);
  const textoSemData = tokens.filter((_, i) => !indicesData.has(i));

  const temVerboAporte = norms.some((n) => VERBOS_APORTE.has(n));

  // Falta o valor: a resposta da pessoa completa o registro pendente.
  if (valores.length === 0) {
    const tipoSugerido: TipoTransacao = norms.some((n) => VERBOS_RECEITA.has(n)) ? 'receita' : 'despesa';
    const { categoria, origem } = classificarCategoria(textoOriginal, tipoSugerido, aprendidas);
    const descricao = limparDescricao(
      tokens,
      new Set(tokens.map((_, i) => i).filter((i) => indicesData.has(i))),
    );
    const temIndicacao =
      norms.some((n) => VERBOS_DESPESA.has(n) || VERBOS_RECEITA.has(n) || VERBOS_APORTE.has(n)) ||
      origem !== 'padrao';
    if (!temIndicacao || !descricao) {
      return { kind: 'nao-entendido', exemplos: EXEMPLOS_NAO_ENTENDIDO };
    }
    return {
      kind: 'faltando',
      campo: 'valor',
      tipo: tipoSugerido,
      descricao,
      categoria,
      categoriaOrigem: origem,
      data,
    };
  }

  const valor = valores[0]!;
  const remover = new Set<number>([...indicesData, ...valor.indices]);

  // Aporte em meta: verbo de guardar + valor + prep + nome da meta.
  if (temVerboAporte) {
    const depoisValor = tokens
      .map((t, i) => ({ t, i }))
      .filter(({ i }) => i > Math.max(...valor.indices));
    const prepIdx = depoisValor.findIndex(({ t }) =>
      ['para', 'pra', 'na', 'no', 'em', 'para-a'].includes(t.norm),
    );
    const metaTokens =
      prepIdx >= 0
        ? depoisValor
            .slice(prepIdx + 1)
            .filter(({ i }) => !indicesData.has(i))
            .map(({ t }) => t)
        : depoisValor.filter(({ i }) => !remover.has(i)).map(({ t }) => t);
    const metaPartes = metaTokens
      .map((t) => t.original.replace(/^[.,;:!?]+|[.,;:!?]+$/g, ''))
      .filter((p) => p.length > 0);
    // Remove artigo/meta no início: "a viagem", "o carro", "meta viagem".
    while (
      metaPartes.length > 1 &&
      ['a', 'o', 'as', 'os', 'meta'].includes(normalizarPalavra(metaPartes[0] ?? ''))
    ) {
      metaPartes.shift();
    }
    const metaNomeBruta = metaPartes.join(' ').trim();
    if (!metaNomeBruta) {
      return {
        kind: 'faltando',
        campo: 'meta',
        valorCentavos: valor.centavos,
        data,
      };
    }
    // Nome da meta em minúsculas, sem acento obrigatório não é exigido;
    // mantemos só a primeira palavra se houver data/prep sobrando.
    const metaNome = metaNomeBruta.toLowerCase();
    return {
      kind: 'aporte',
      valorCentavos: valor.centavos,
      metaNome,
      descricao: metaNomeBruta,
      data,
    };
  }

  const tipo: TipoTransacao =
    norms.some((n) => VERBOS_RECEITA.has(n)) ||
    (!norms.some((n) => VERBOS_DESPESA.has(n)) &&
      classificarCategoria(textoSemData.map((t) => t.original).join(' '), 'receita', aprendidas).origem !==
        'padrao')
      ? 'receita'
      : 'despesa';

  // Tem valor, mas não diz com o que foi.
  const descricao = limparDescricao(tokens, remover);
  if (!descricao) {
    return {
      kind: 'faltando',
      campo: 'descricao',
      tipo,
      valorCentavos: valor.centavos,
      data,
    };
  }

  const { categoria, origem } = classificarCategoria(textoOriginal, tipo, aprendidas);
  return {
    kind: 'transacao',
    tipo,
    valorCentavos: valor.centavos,
    categoria,
    categoriaOrigem: origem,
    descricao,
    data,
  };
}

/** Primeiro valor em reais de um texto curto (ex.: a resposta "40" a "quanto foi?"). */
export function extrairValorCentavos(texto: string): number | null {
  const valores = encontrarValores(tokenizar(texto));
  return valores[0]?.centavos ?? null;
}
