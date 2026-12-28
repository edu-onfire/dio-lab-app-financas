import { useCallback, useEffect, useMemo, useState } from 'react';

import { Ajustes } from './componentes/Ajustes';
import { BoasVindas } from './componentes/BoasVindas';
import { Chat } from './componentes/Chat';
import { Extrato } from './componentes/Extrato';
import { Metas } from './componentes/Metas';
import { Relatorios } from './componentes/Relatorios';
import { useSobra } from './hooks/useSobra';
import { hojeLocalISO } from './lib/datas';
import { escolherDicaDoDia, gerarDicas } from './lib/dicas';

export const APP_NAME = 'sobra';

const NAVIGATION = [
  { label: 'Início', href: '#/', rota: '/' },
  { label: 'Extrato', href: '#/extrato', rota: '/extrato' },
  { label: 'Metas', href: '#/metas', rota: '/metas' },
  { label: 'Relatórios', href: '#/relatorios', rota: '/relatorios' },
  { label: 'Ajustes', href: '#/ajustes', rota: '/ajustes' },
] as const;

type Rota = (typeof NAVIGATION)[number]['rota'];

function rotaDoHash(): Rota {
  const hash = window.location.hash.replace(/^#/, '');
  const conhecida = NAVIGATION.find((item) => item.rota === hash);
  return conhecida ? conhecida.rota : '/';
}

/**
 * Shell do app: navegação por hash (recarregar não causa 404 no GitHub
 * Pages) e troca entre as cinco telas.
 */
export function App() {
  const { ...sobra } = useSobra();
  const [rota, setRota] = useState<Rota>(() => rotaDoHash());
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const referencia = useMemo(() => hojeLocalISO(), []);

  const dicaDoDia = useMemo(() => {
    if (!sobra.carregado) return null;
    const candidatas = gerarDicas(sobra.transacoes, sobra.metas, referencia);
    return escolherDicaDoDia(candidatas, sobra.ultimaDica, referencia);
  }, [sobra.carregado, sobra.transacoes, sobra.metas, sobra.ultimaDica, referencia]);

  useEffect(() => {
    const aoMudar = () => setRota(rotaDoHash());
    window.addEventListener('hashchange', aoMudar);
    return () => window.removeEventListener('hashchange', aoMudar);
  }, []);

  const irParaExtratoEditando = useCallback((id: string) => {
    setEditandoId(id);
    window.location.hash = '/extrato';
    setRota('/extrato');
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <p className="app-name">{APP_NAME}</p>
        <nav aria-label="Principal">
          <ul className="app-nav">
            {NAVIGATION.map((item) => (
              <li key={item.rota}>
                <a
                  href={item.href}
                  aria-current={rota === item.rota ? 'page' : undefined}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="app-main">
        {!sobra.carregado ? (
          <p>Carregando seus dados…</p>
        ) : sobra.erro ? (
          <p className="erro" role="alert">
            {sobra.erro}
          </p>
        ) : sobra.boasVindasVista === false ? (
          <BoasVindas onComecar={() => void sobra.marcarBoasVindasVista()} />
        ) : rota === '/extrato' ? (
          <Extrato
            transacoes={sobra.transacoes}
            referencia={referencia}
            editandoId={editandoId}
            onEditar={sobra.editar}
            onRemover={sobra.remover}
            onFecharEdicao={() => setEditandoId(null)}
          />
        ) : rota === '/metas' ? (
          <Metas
            metas={sobra.metas}
            transacoes={sobra.transacoes}
            referencia={referencia}
            onCriar={sobra.criarMeta}
            onEditar={sobra.editarMeta}
            onExcluir={sobra.excluirMeta}
          />
        ) : rota === '/relatorios' ? (
          <Relatorios transacoes={sobra.transacoes} referencia={referencia} />
        ) : rota === '/ajustes' ? (
          <Ajustes
            transacoes={sobra.transacoes}
            aprendidas={sobra.aprendidas}
            ultimoBackupEm={sobra.ultimoBackupEm}
            referencia={referencia}
            onExportarJson={sobra.exportarBackupJson}
            onExportarCsv={sobra.exportarBackupCsv}
            onImportar={sobra.importarBackupTexto}
            onApagarAssociacao={sobra.apagarAssociacao}
            onApagarTudo={sobra.apagarTudo}
          />
        ) : (
          <Chat
            transacoes={sobra.transacoes}
            aprendidas={sobra.aprendidas}
            referencia={referencia}
            buscarMetaPorNome={sobra.buscarMetaPorNome}
            onCriarMeta={sobra.criarMeta}
            onAdicionar={sobra.adicionar}
            onRemover={sobra.remover}
            onEditarTransacao={irParaExtratoEditando}
            dicaDoDia={dicaDoDia}
            onDicaExibida={sobra.registrarDicaExibida}
          />
        )}
      </main>

      <footer className="app-footer">
        <p>
          Seus dados ficam apenas neste navegador e não são enviados para
          nenhum servidor.
        </p>
      </footer>
    </div>
  );
}
