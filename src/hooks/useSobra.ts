import { useCallback, useEffect, useState } from 'react';

import { db } from '../lib/banco';
import { normalizarTexto } from '../lib/normalizar';
import {
  adicionarTransacao,
  atualizarTransacao,
  definirConfiguracao,
  excluirTransacao,
  listarMetas,
  listarTransacoes,
  mapaAprendidas,
  obterConfiguracao,
} from '../lib/repositorio';
import type { MudancasTransacao } from '../lib/repositorio';
import type { Meta, NovaTransacao, Transacao } from '../lib/tipos';

const CHAVE_BOAS_VINDAS = 'boas-vindas-vista';

export function useSobra() {
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [metas, setMetas] = useState<Meta[]>([]);
  const [aprendidas, setAprendidas] = useState<Record<string, string>>({});
  const [boasVindasVista, setBoasVindasVista] = useState<boolean | null>(null);
  const [carregado, setCarregado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const [lista, listaMetas, mapa, vista] = await Promise.all([
      listarTransacoes(db),
      listarMetas(db),
      mapaAprendidas(db),
      obterConfiguracao(db, CHAVE_BOAS_VINDAS),
    ]);
    return { lista, listaMetas, mapa, vista };
  }, []);

  const aplicar = useCallback(
    (dados: Awaited<ReturnType<typeof carregar>>) => {
      setTransacoes(dados.lista);
      setMetas(dados.listaMetas);
      setAprendidas(dados.mapa);
      setBoasVindasVista(dados.vista === 'sim');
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
    carregado,
    erro,
    adicionar,
    editar,
    remover,
    marcarBoasVindasVista,
    buscarMetaPorNome,
  };
}
