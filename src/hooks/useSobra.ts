import { useCallback, useEffect, useState } from 'react';

import { db } from '../lib/banco';
import { normalizarTexto } from '../lib/normalizar';
import {
  criarBackup,
  gerarCsv,
  nomeArquivoBackup,
  nomeArquivoCsv,
  serializarBackup,
  validarBackup,
} from '../lib/backup';
import type { ModoImportacao } from '../lib/backup';
import { hojeLocalISO } from '../lib/datas';
import type { Dica, UltimaDica } from '../lib/dicas';
import { inicioDaSemana } from '../lib/metas';
import {
  adicionarTransacao,
  apagarAssociacao as apagarAssociacaoRepo,
  apagarTodosDados,
  atualizarMeta,
  atualizarTransacao,
  criarMeta as criarMetaRepo,
  definirConfiguracao,
  excluirMeta as excluirMetaRepo,
  excluirTransacao,
  importarBackup as importarBackupRepo,
  listarAprendidas,
  listarMetas,
  listarTransacoes,
  mapaAprendidas,
  obterConfiguracao,
} from '../lib/repositorio';
import type { MudancasMeta, MudancasTransacao, ResultadoImportacao } from '../lib/repositorio';
import type { Meta, NovaTransacao, Transacao } from '../lib/tipos';

const CHAVE_BOAS_VINDAS = 'boas-vindas-vista';
const CHAVE_ULTIMA_DICA_CHAVE = 'ultima-dica-chave';
const CHAVE_ULTIMA_DICA_DATA = 'ultima-dica-data';
const CHAVE_ULTIMA_DICA_SEMANA = 'ultima-dica-semana';
const CHAVE_ULTIMO_BACKUP = 'ultimo-backup-em';

export function useSobra() {
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [metas, setMetas] = useState<Meta[]>([]);
  const [aprendidas, setAprendidas] = useState<Record<string, string>>({});
  const [boasVindasVista, setBoasVindasVista] = useState<boolean | null>(null);
  const [ultimaDica, setUltimaDica] = useState<UltimaDica | null>(null);
  const [ultimoBackupEm, setUltimoBackupEm] = useState<string | null>(null);
  const [carregado, setCarregado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const [lista, listaMetas, mapa, vista, dicaChave, dicaData, dicaSemana, ultimoBackup] =
      await Promise.all([
        listarTransacoes(db),
        listarMetas(db),
        mapaAprendidas(db),
        obterConfiguracao(db, CHAVE_BOAS_VINDAS),
        obterConfiguracao(db, CHAVE_ULTIMA_DICA_CHAVE),
        obterConfiguracao(db, CHAVE_ULTIMA_DICA_DATA),
        obterConfiguracao(db, CHAVE_ULTIMA_DICA_SEMANA),
        obterConfiguracao(db, CHAVE_ULTIMO_BACKUP),
      ]);
    const ultima =
      dicaChave && dicaData && dicaSemana
        ? { chave: dicaChave, data: dicaData, semanaInicio: dicaSemana }
        : null;
    return { lista, listaMetas, mapa, vista, ultima, ultimoBackup: ultimoBackup ?? null };
  }, []);

  const aplicar = useCallback(
    (dados: Awaited<ReturnType<typeof carregar>>) => {
      setTransacoes(dados.lista);
      setMetas(dados.listaMetas);
      setAprendidas(dados.mapa);
      setBoasVindasVista(dados.vista === 'sim');
      setUltimaDica(dados.ultima);
      setUltimoBackupEm(dados.ultimoBackup);
      setErro(null);
      setCarregado(true);
    },
    [],
  );

  const atualizar = useCallback(async () => {
    try {
      aplicar(await carregar());
    } catch {
      setErro('Não consegui abrir seus dados salvos neste navegador.');
      setCarregado(true);
    }
  }, [aplicar, carregar]);

  useEffect(() => {
    let ativo = true;
    carregar()
      .then((dados) => {
        if (ativo) aplicar(dados);
      })
      .catch(() => {
        if (ativo) {
          setErro('Não consegui abrir seus dados salvos neste navegador.');
          setCarregado(true);
        }
      });
    return () => {
      ativo = false;
    };
  }, [aplicar, carregar]);

  const adicionar = useCallback(
    async (dados: NovaTransacao): Promise<Transacao> => {
      const criada = await adicionarTransacao(db, dados);
      await atualizar();
      return criada;
    },
    [atualizar],
  );

  const editar = useCallback(
    async (id: string, mudancas: MudancasTransacao): Promise<Transacao> => {
      const depois = await atualizarTransacao(db, id, mudancas);
      await atualizar();
      return depois;
    },
    [atualizar],
  );

  const remover = useCallback(
    async (id: string): Promise<void> => {
      await excluirTransacao(db, id);
      await atualizar();
    },
    [atualizar],
  );

  const marcarBoasVindasVista = useCallback(async () => {
    await definirConfiguracao(db, CHAVE_BOAS_VINDAS, 'sim');
    setBoasVindasVista(true);
  }, []);

  const criarMeta = useCallback(
    async (dados: Omit<Meta, 'id' | 'criadaEm'>): Promise<Meta> => {
      const criada = await criarMetaRepo(db, dados);
      await atualizar();
      return criada;
    },
    [atualizar],
  );

  const editarMeta = useCallback(
    async (id: string, mudancas: MudancasMeta): Promise<Meta> => {
      const depois = await atualizarMeta(db, id, mudancas);
      await atualizar();
      return depois;
    },
    [atualizar],
  );

  const excluirMeta = useCallback(
    async (id: string): Promise<void> => {
      await excluirMetaRepo(db, id);
      await atualizar();
    },
    [atualizar],
  );

  const registrarDicaExibida = useCallback(
    async (dica: Dica, referencia: string): Promise<void> => {
      await Promise.all([
        definirConfiguracao(db, CHAVE_ULTIMA_DICA_CHAVE, dica.chave),
        definirConfiguracao(db, CHAVE_ULTIMA_DICA_DATA, referencia),
        definirConfiguracao(db, CHAVE_ULTIMA_DICA_SEMANA, inicioDaSemana(referencia)),
      ]);
      setUltimaDica({
        chave: dica.chave,
        data: referencia,
        semanaInicio: inicioDaSemana(referencia),
      });
    },
    [],
  );

  const registrarBackupAgora = useCallback(async () => {
    const agora = new Date().toISOString();
    await definirConfiguracao(db, CHAVE_ULTIMO_BACKUP, agora);
    setUltimoBackupEm(agora);
  }, []);

  const exportarBackupJson = useCallback(async (): Promise<{ nome: string; texto: string }> => {
    const [lista, listaMetas, listaAprendidas] = await Promise.all([
      listarTransacoes(db),
      listarMetas(db),
      listarAprendidas(db),
    ]);
    const backup = criarBackup(lista, listaMetas, listaAprendidas, new Date().toISOString());
    await registrarBackupAgora();
    return { nome: nomeArquivoBackup(hojeLocalISO()), texto: serializarBackup(backup) };
  }, [registrarBackupAgora]);

  const exportarBackupCsv = useCallback(async (): Promise<{ nome: string; texto: string }> => {
    const lista = await listarTransacoes(db);
    await registrarBackupAgora();
    return { nome: nomeArquivoCsv(hojeLocalISO()), texto: gerarCsv(lista) };
  }, [registrarBackupAgora]);

  const importarBackupTexto = useCallback(
    async (texto: string, modo: ModoImportacao): Promise<ResultadoImportacao> => {
      let desconhecido: unknown;
      try {
        desconhecido = JSON.parse(texto) as unknown;
      } catch {
        throw new Error('Não consegui ler este arquivo. Nada foi alterado.');
      }
      const validacao = validarBackup(desconhecido);
      if (!validacao.ok || !validacao.backup) {
        throw new Error(`Arquivo inválido. Nada foi alterado. ${validacao.erros[0] ?? ''}`);
      }
      const resultado = await importarBackupRepo(db, validacao.backup, modo);
      await registrarBackupAgora();
      await atualizar();
      return resultado;
    },
    [atualizar, registrarBackupAgora],
  );

  const apagarAssociacao = useCallback(
    async (palavra: string): Promise<void> => {
      await apagarAssociacaoRepo(db, palavra);
      await atualizar();
    },
    [atualizar],
  );

  const apagarTudo = useCallback(async (): Promise<void> => {
    await apagarTodosDados(db);
    await atualizar();
  }, [atualizar]);

  const buscarMetaPorNome = useCallback(
    (nome: string): Meta | undefined => {
      const alvo = normalizarTexto(nome).trim();
      return metas.find((m) => normalizarTexto(m.nome).trim() === alvo);
    },
    [metas],
  );

  return {
    transacoes,
    metas,
    aprendidas,
    boasVindasVista,
    ultimaDica,
    ultimoBackupEm,
    carregado,
    erro,
    adicionar,
    editar,
    remover,
    criarMeta,
    editarMeta,
    excluirMeta,
    registrarDicaExibida,
    exportarBackupJson,
    exportarBackupCsv,
    importarBackupTexto,
    apagarAssociacao,
    apagarTudo,
    marcarBoasVindasVista,
    buscarMetaPorNome,
  };
}
