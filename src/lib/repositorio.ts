import type { BackupSobra, ModoImportacao } from './backup';
import type { SobraDB } from './banco';
import { normalizarTexto } from './normalizar';
import type {
  AssociacaoAprendida,
  FiltrosTransacoes,
  Meta,
  NovaTransacao,
  Transacao,
} from './tipos';

export function novoId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

const PALAVRAS_IGNORADAS = new Set([
  'de', 'do', 'da', 'dos', 'das', 'no', 'na', 'nos', 'nas', 'em', 'com',
  'para', 'pra', 'por', 'pelo', 'pela', 'o', 'a', 'os', 'as', 'um', 'uma',
  'uns', 'umas', 'meu', 'minha', 'ontem', 'hoje', 'anteontem',
]);

/** Palavras significativas da descrição, normalizadas, para aprender a categoria. */
export function palavrasAprendiveis(descricao: string): string[] {
  const palavras = normalizarTexto(descricao)
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length >= 3 && !/^\d+$/.test(p) && !PALAVRAS_IGNORADAS.has(p));
  return [...new Set(palavras)];
}

export async function adicionarTransacao(
  banco: SobraDB,
  dados: NovaTransacao,
): Promise<Transacao> {
  const agora = new Date().toISOString();
  const transacao: Transacao = {
    id: novoId(),
    tipo: dados.tipo,
    valorCentavos: dados.valorCentavos,
    categoria: dados.categoria,
    descricao: dados.descricao,
    data: dados.data,
    metaId: dados.metaId ?? null,
    criadaEm: agora,
    atualizadaEm: agora,
  };
  await banco.transacoes.add(transacao);
  return transacao;
}

export async function listarTransacoes(
  banco: SobraDB,
  filtros: FiltrosTransacoes = {},
): Promise<Transacao[]> {
  let lista = await banco.transacoes.orderBy('data').toArray();
  lista = lista.sort((a, b) =>
    a.data === b.data
      ? b.criadaEm.localeCompare(a.criadaEm)
      : b.data.localeCompare(a.data),
  );

  if (filtros.tipo && filtros.tipo !== 'todas') {
    lista = lista.filter((t) => t.tipo === filtros.tipo);
  }
  if (filtros.categoria && filtros.categoria !== 'todas') {
    lista = lista.filter((t) => t.categoria === filtros.categoria);
  }
  if (filtros.de) {
    lista = lista.filter((t) => t.data >= filtros.de!);
  }
  if (filtros.ate) {
    lista = lista.filter((t) => t.data <= filtros.ate!);
  }
  const busca = filtros.busca?.trim().toLowerCase();
  if (busca) {
    lista = lista.filter((t) =>
      normalizarTexto(`${t.descricao} ${t.categoria}`).includes(normalizarTexto(busca)),
    );
  }
  return lista;
}

export async function buscarTransacao(
  banco: SobraDB,
  id: string,
): Promise<Transacao | undefined> {
  return banco.transacoes.get(id);
}

export interface MudancasTransacao {
  tipo?: Transacao['tipo'];
  valorCentavos?: number;
  categoria?: string;
  descricao?: string;
  data?: string;
  metaId?: string | null;
}

/**
 * Atualiza uma transação. Se a categoria mudou (correção da pessoa),
 * memoriza a associação palavra → categoria para os próximos registros.
 */
export async function atualizarTransacao(
  banco: SobraDB,
  id: string,
  mudancas: MudancasTransacao,
): Promise<Transacao> {
  const atual = await banco.transacoes.get(id);
  if (!atual) throw new Error('Transação não encontrada.');

  const categoriaMudou =
    mudancas.categoria !== undefined && mudancas.categoria !== atual.categoria;
  const tipoFinal = mudancas.tipo ?? atual.tipo;

  await banco.transacoes.update(id, {
    ...mudancas,
    atualizadaEm: new Date().toISOString(),
  });

  if (categoriaMudou && tipoFinal !== 'aporte') {
    const descricaoBase = mudancas.descricao ?? atual.descricao;
    for (const palavra of palavrasAprendiveis(descricaoBase)) {
      await banco.aprendidas.put({ palavra, categoria: mudancas.categoria! });
    }
  }

  const depois = await banco.transacoes.get(id);
  if (!depois) throw new Error('Transação não encontrada.');
  return depois;
}

export async function excluirTransacao(banco: SobraDB, id: string): Promise<void> {
  await banco.transacoes.delete(id);
}

export async function mapaAprendidas(banco: SobraDB): Promise<Record<string, string>> {
  const lista = await banco.aprendidas.toArray();
  return Object.fromEntries(lista.map((a) => [a.palavra, a.categoria]));
}

export async function listarMetas(banco: SobraDB): Promise<Meta[]> {
  const lista = await banco.metas.toArray();
  return lista.sort((a, b) => a.criadaEm.localeCompare(b.criadaEm));
}

export async function criarMeta(
  banco: SobraDB,
  dados: Omit<Meta, 'id' | 'criadaEm'>,
): Promise<Meta> {
  const meta: Meta = { ...dados, id: novoId(), criadaEm: new Date().toISOString() };
  await banco.metas.add(meta);
  return meta;
}

export interface MudancasMeta {
  tipo?: Meta['tipo'];
  nome?: string;
  categoria?: string | null;
  valorAlvoCentavos?: number;
  prazo?: string | null;
}

export async function atualizarMeta(
  banco: SobraDB,
  id: string,
  mudancas: MudancasMeta,
): Promise<Meta> {
  const atual = await banco.metas.get(id);
  if (!atual) throw new Error('Meta não encontrada.');
  await banco.metas.update(id, mudancas);
  const depois = await banco.metas.get(id);
  if (!depois) throw new Error('Meta não encontrada.');
  return depois;
}

/**
 * Exclui a meta e desvincula seus aportes (os registros continuam no extrato,
 * só deixam de contar para uma meta que não existe mais).
 */
export async function excluirMeta(banco: SobraDB, id: string): Promise<void> {
  await banco.transacoes.where('metaId').equals(id).modify({ metaId: null });
  await banco.metas.delete(id);
}

/** Busca meta pelo nome ignorando acentos, maiúsculas e espaços nas bordas. */
export async function buscarMetaPorNome(
  banco: SobraDB,
  nome: string,
): Promise<Meta | undefined> {
  const alvo = normalizarTexto(nome).trim();
  const metas = await banco.metas.toArray();
  return metas.find((m) => normalizarTexto(m.nome).trim() === alvo);
}

export async function obterConfiguracao(
  banco: SobraDB,
  chave: string,
): Promise<string | undefined> {
  return (await banco.configuracoes.get(chave))?.valor;
}

export async function definirConfiguracao(
  banco: SobraDB,
  chave: string,
  valor: string,
): Promise<void> {
  await banco.configuracoes.put({ chave, valor });
}

export interface ResultadoImportacao {
  transacoes: number;
  metas: number;
  aprendidas: number;
}

/**
 * Importa um backup já validado.
 * - substituir: apaga transações, metas e aprendidas atuais e fica só com o backup.
 * - juntar: mantém o que já existe; IDs repetidos ganham IDs novos
 *   (e os aportes são religados às metas correspondentes do backup).
 * Configurações (como a data do último backup) não são tocadas aqui.
 */
export async function importarBackup(
  banco: SobraDB,
  backup: BackupSobra,
  modo: ModoImportacao,
): Promise<ResultadoImportacao> {
  await banco.transaction(
    'rw',
    [banco.transacoes, banco.metas, banco.aprendidas],
    async () => {
      if (modo === 'substituir') {
        await banco.transacoes.clear();
        await banco.metas.clear();
        await banco.aprendidas.clear();
      }

      const mapaMetas = new Map<string, string>();
      for (const meta of backup.metas) {
        let idFinal = meta.id;
        if (modo === 'juntar' && (await banco.metas.get(meta.id))) {
          idFinal = novoId();
        }
        mapaMetas.set(meta.id, idFinal);
        await banco.metas.add({ ...meta, id: idFinal });
      }

      for (const transacao of backup.transacoes) {
        let idFinal = transacao.id;
        if (modo === 'juntar' && (await banco.transacoes.get(transacao.id))) {
          idFinal = novoId();
        }
        await banco.transacoes.add({
          ...transacao,
          id: idFinal,
          metaId: transacao.metaId ? (mapaMetas.get(transacao.metaId) ?? transacao.metaId) : null,
        });
      }

      for (const associacao of backup.aprendidas) {
        await banco.aprendidas.put(associacao);
      }
    },
  );

  return {
    transacoes: backup.transacoes.length,
    metas: backup.metas.length,
    aprendidas: backup.aprendidas.length,
  };
}

export async function apagarAssociacao(banco: SobraDB, palavra: string): Promise<void> {
  await banco.aprendidas.delete(palavra);
}

export async function listarAprendidas(banco: SobraDB): Promise<AssociacaoAprendida[]> {
  const lista = await banco.aprendidas.toArray();
  return lista.sort((a, b) => a.palavra.localeCompare(b.palavra, 'pt-BR'));
}

/** Apaga absolutamente tudo do banco do app (transações, metas, aprendidas e configurações). */
export async function apagarTodosDados(banco: SobraDB): Promise<void> {
  await banco.transaction(
    'rw',
    [banco.transacoes, banco.metas, banco.aprendidas, banco.configuracoes],
    async () => {
      await banco.transacoes.clear();
      await banco.metas.clear();
      await banco.aprendidas.clear();
      await banco.configuracoes.clear();
    },
  );
}

export type { AssociacaoAprendida };
