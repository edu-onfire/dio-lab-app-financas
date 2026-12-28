import { useCallback, useEffect, useState } from 'react';

import { db } from '../lib/banco';
import { normalizarTexto } from '../lib/normalizar';
import type { Dica, UltimaDica } from '../lib/dicas';
import { inicioDaSemana } from '../lib/metas';
import {
  adicionarTransacao,
  atualizarMeta,
  atualizarTransacao,
  criarMeta as criarMetaRepo,
  definirConfiguracao,
  excluirMeta as excluirMetaRepo,
  excluirTransacao,
  listarMetas,
  listarTransacoes,
  mapaAprendidas,
  obterConfiguracao,
} from '../lib/repositorio';
import type { MudancasMeta, MudancasTransacao } from '../lib/repositorio';
import type { Meta, NovaTransacao, Transacao } from '../lib/tipos';

const CHAVE_BOAS_VINDAS = 'boas-vindas-vista';
const CHAVE_ULTIMA_DICA_CHAVE = 'ultima-dica-chave';
const CHAVE_ULTIMA_DICA_DATA = 'ultima-dica-data';
const CHAVE_ULTIMA_DICA_SEMANA = 'ultima-dica-semana';

export function useSobra() {
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [metas, setMetas] = useState<Meta[]>([]);
  const [aprendidas, setAprendidas] = useState<Record<string, string>>({});
  const [boasVindasVista, setBoasVindasVista] = useState<boolean | null>(null);
  const [ultimaDica, setUltimaDica] = useState<UltimaDica | null>(null);
  const [carregado, setCarregado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const [lista, listaMetas, mapa, vista, dicaChave, dicaData, dicaSemana] =
      await Promise.all([
        listarTransacoes(db),
        listarMetas(db),
        mapaAprendidas(db),
        obterConfiguracao(db, CHAVE_BOAS_VINDAS),
        obterConfiguracao(db, CHAVE_ULTIMA_DICA_CHAVE),
        obterConfiguracao(db, CHAVE_ULTIMA_DICA_DATA),
        obterConfiguracao(db, CHAVE_ULTIMA_DICA_SEMANA),
      ]);
    const ultima =
      dicaChave && dicaData && dicaSemana
        ? { chave: dicaChave, data: dicaData, semanaInicio: dicaSemana }
        : null;
    return { lista, listaMetas, mapa, vista, ultima };
  }, []);

  const aplicar = useCallback(
    (dados: Awaited<ReturnType<typeof carregar>>) => {
      setTransacoes(dados.lista);
      setMetas(dados.listaMetas);
      setAprendidas(dados.mapa);
      setBoasVindasVista(dados.vista === 'sim');
      setUltimaDica(dados.ultima);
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
    carregado,
    erro,
    adicionar,
    editar,
    remover,
    criarMeta,
    editarMeta,
    excluirMeta,
    registrarDicaExibida,
    marcarBoasVindasVista,
    buscarMetaPorNome,
  };
}
