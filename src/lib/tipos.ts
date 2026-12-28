export type TipoTransacaoBanco = 'despesa' | 'receita' | 'aporte';

export interface Transacao {
  id: string;
  tipo: TipoTransacaoBanco;
  /** Sempre em centavos, como número inteiro (R$ 32,50 = 3250). */
  valorCentavos: number;
  categoria: string;
  descricao: string;
  /** AAAA-MM-DD no fuso local. */
  data: string;
  /** Só preenchido em aportes. */
  metaId: string | null;
  criadaEm: string;
  atualizadaEm: string;
}

export type TipoMeta = 'limite' | 'juntar';

export interface Meta {
  id: string;
  tipo: TipoMeta;
  nome: string;
  /** Obrigatória em metas de limite. */
  categoria: string | null;
  valorAlvoCentavos: number;
  /** AAAA-MM-DD ou nulo (prazo opcional em "juntar dinheiro"). */
  prazo: string | null;
  criadaEm: string;
}

export interface AssociacaoAprendida {
  /** Palavra normalizada (sem acento/caixa). */
  palavra: string;
  categoria: string;
}

export interface Configuracao {
  chave: string;
  valor: string;
}

export interface NovaTransacao {
  tipo: TipoTransacaoBanco;
  valorCentavos: number;
  categoria: string;
  descricao: string;
  data: string;
  metaId?: string | null;
}

export interface FiltrosTransacoes {
  busca?: string;
  tipo?: TipoTransacaoBanco | 'todas';
  categoria?: string | 'todas';
  /** Período inclusivo por comparação de strings AAAA-MM-DD. */
  de?: string;
  ate?: string;
}
