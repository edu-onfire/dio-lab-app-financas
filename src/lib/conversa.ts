import { classificarCategoria } from './categorias';
import type { CategoriasAprendidas, TipoTransacao } from './categorias';
import { somarDias } from './datas';
import { formatarCentavos, nomeDoMes } from './dinheiro';
import { extrairValorCentavos, interpretarFrase } from './interpretar';
import type { PeriodoPergunta, ResultadoInterpretacao } from './interpretar';
import { normalizarTexto } from './normalizar';
import type { Transacao } from './tipos';

/** Pergunta que o app fez e que a próxima resposta da pessoa completa. */
export type Pendente =
  | {
      campo: 'valor';
      tipo: TipoTransacao;
      descricao: string;
      categoria: string;
      categoriaOrigem: 'aprendida' | 'dicionario' | 'padrao';
      data: string;
    }
  | {
      campo: 'descricao';
      tipo: TipoTransacao;
      valorCentavos: number;
      data: string;
    }
  | {
      campo: 'meta';
      valorCentavos: number;
      data: string;
    }
  | {
      /** Aporte para uma meta que ainda não existe: criar a meta primeiro (o Chat conduz). */
      campo: 'criar-meta';
      metaNome: string;
      valorCentavos: number;
      data: string;
    };

export function pendenteDe(resultado: ResultadoInterpretacao): Pendente | null {
  if (resultado.kind !== 'faltando') return null;
  if (resultado.campo === 'valor' && resultado.descricao) {
    return {
      campo: 'valor',
      tipo: resultado.tipo ?? 'despesa',
      descricao: resultado.descricao,
      categoria: resultado.categoria ?? 'Outros',
      categoriaOrigem: resultado.categoriaOrigem ?? 'padrao',
      data: resultado.data ?? '',
    };
  }
  if (resultado.campo === 'descricao' && resultado.valorCentavos !== undefined) {
    return {
      campo: 'descricao',
      tipo: resultado.tipo ?? 'despesa',
      valorCentavos: resultado.valorCentavos,
      data: resultado.data ?? '',
    };
  }
  if (resultado.campo === 'meta' && resultado.valorCentavos !== undefined) {
    return {
      campo: 'meta',
      valorCentavos: resultado.valorCentavos,
      data: resultado.data ?? '',
    };
  }
  return null;
}

/**
 * Completa um registro pendente com a resposta da pessoa.
 * Retorna null quando a resposta ainda não completa (o app pergunta de novo).
 */
export function completarPendente(
  pendente: Pendente,
  resposta: string,
  referencia: string,
  aprendidas: CategoriasAprendidas = {},
): ResultadoInterpretacao | null {
  const texto = resposta.trim();
  if (!texto) return null;

  if (pendente.campo === 'valor') {
    const valor = extrairValorCentavos(texto);
    if (valor === null) {
      // A pessoa pode ter escrito a frase inteira de novo.
      const r = interpretarFrase(texto, pendente.data || referencia, {
        categoriasAprendidas: aprendidas,
      });
      return r.kind === 'transacao' ? r : null;
    }
    return {
      kind: 'transacao',
      tipo: pendente.tipo,
      valorCentavos: valor,
      categoria: pendente.categoria,
      categoriaOrigem: pendente.categoriaOrigem,
      descricao: pendente.descricao,
      data: pendente.data || referencia,
    };
  }

  if (pendente.campo === 'descricao') {
    // Resposta só com número não diz com o que foi.
    if (extrairValorCentavos(texto) !== null && !/[a-zà-ÿ]/i.test(texto)) return null;
    const descricao = texto.replace(/[.!?]+$/, '');
    const { categoria, origem } = classificarCategoria(
      descricao,
      pendente.tipo,
      aprendidas,
    );
    return {
      kind: 'transacao',
      tipo: pendente.tipo,
      valorCentavos: pendente.valorCentavos,
      categoria,
      categoriaOrigem: origem,
      descricao,
      data: pendente.data || referencia,
    };
  }

  if (pendente.campo === 'meta') {
    const metaNomeBruta = texto
      .replace(/^(a|o|as|os|meta)\s+/i, '')
      .replace(/[.!?]+$/, '')
      .trim();
    if (!metaNomeBruta) return null;
    return {
      kind: 'aporte',
      valorCentavos: pendente.valorCentavos,
      metaNome: metaNomeBruta.toLowerCase(),
      descricao: metaNomeBruta,
      data: pendente.data || referencia,
    };
  }

  return null;
}

/** "sim", "ok", "pode", "isso" → true; "não", "pular" → false; outro texto → null. */
export function interpretarSimNao(resposta: string): boolean | null {
  const texto = normalizarTexto(resposta).trim().replace(/[.!?]+$/, '');
  if (['sim', 'ok', 'pode', 'isso', 'registra', 'registrar', 'salva', 'salvar', 'confirmo', 'pode registrar'].includes(texto)) {
    return true;
  }
  if (['nao', 'não', 'pula', 'pular', 'ignora', 'ignorar', 'deixa'].includes(texto)) {
    return false;
  }
  return null;
}

function dentroDoPeriodo(data: string, periodo: PeriodoPergunta, referencia: string): boolean {
  const anoRef = referencia.slice(0, 4);
  const mesRef = referencia.slice(5, 7);
  switch (periodo) {
    case 'hoje':
      return data === referencia;
    case 'ontem':
      return data === somarDias(referencia, -1);
    case 'este-mes':
      return data.startsWith(`${anoRef}-${mesRef}`);
    case 'mes-passado': {
      const [ano, mes] = referencia.split('-').map(Number) as [number, number, number];
      const mesAnt = mes === 1 ? '12' : String(mes - 1).padStart(2, '0');
      const anoAnt = mes === 1 ? String(ano - 1) : String(ano);
      return data.startsWith(`${anoAnt}-${mesAnt}`);
    }
    case 'ultimos-3-meses': {
      const [ano, mes] = referencia.split('-').map(Number) as [number, number, number];
      const mesInicio = mes - 2;
      const anoInicio = mesInicio < 1 ? ano - 1 : ano;
      const mesInicioStr = String(mesInicio < 1 ? mesInicio + 12 : mesInicio).padStart(2, '0');
      const inicio = `${anoInicio}-${mesInicioStr}-01`;
      return data >= inicio && data <= referencia;
    }
  }
}

function rotuloPeriodo(periodo: PeriodoPergunta, referencia: string): string {
  switch (periodo) {
    case 'hoje':
      return 'hoje';
    case 'ontem':
      return 'ontem';
    case 'este-mes':
      return `em ${nomeDoMes(referencia)} (este mês)`;
    case 'mes-passado':
      return 'no mês passado';
    case 'ultimos-3-meses':
      return 'nos últimos 3 meses';
  }
}

/**
 * Responde perguntas de totais e saldo a partir das transações já salvas.
 * Aportes não entram em despesas nem receitas.
 */
export function responderPergunta(
  metrica: 'gasto' | 'receita' | 'saldo',
  categoria: string | undefined,
  periodo: PeriodoPergunta,
  transacoes: readonly Transacao[],
  referencia: string,
): string {
  const noPeriodo = transacoes.filter((t) => dentroDoPeriodo(t.data, periodo, referencia));
  const receitas = noPeriodo
    .filter((t) => t.tipo === 'receita' && (!categoria || t.categoria === categoria))
    .reduce((soma, t) => soma + t.valorCentavos, 0);
  const despesas = noPeriodo
    .filter((t) => t.tipo === 'despesa' && (!categoria || t.categoria === categoria))
    .reduce((soma, t) => soma + t.valorCentavos, 0);
  const onde = categoria ? ` com ${categoria}` : '';
  const quando = rotuloPeriodo(periodo, referencia);

  if (metrica === 'gasto') {
    return `Você gastou ${formatarCentavos(despesas)}${onde} ${quando}.`;
  }
  if (metrica === 'receita') {
    return `Você recebeu ${formatarCentavos(receitas)}${onde} ${quando}.`;
  }
  return `Seu saldo ${quando} é ${formatarCentavos(receitas - despesas)} (receitas ${formatarCentavos(receitas)} − despesas ${formatarCentavos(despesas)}).`;
}
