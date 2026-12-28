import { useId, useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';

import { CATEGORIAS_DESPESA, CATEGORIAS_RECEITA } from '../lib/categorias';
import {
  validarBackup,
} from '../lib/backup';
import type { ModoImportacao } from '../lib/backup';
import type { ResultadoImportacao } from '../lib/repositorio';
import { formatarData } from '../lib/dinheiro';
import type { Transacao } from '../lib/tipos';

interface Propriedades {
  transacoes: readonly Transacao[];
  aprendidas: Readonly<Record<string, string>>;
  ultimoBackupEm: string | null;
  referencia: string;
  onExportarJson: () => Promise<{ nome: string; texto: string }>;
  onExportarCsv: () => Promise<{ nome: string; texto: string }>;
  onImportar: (texto: string, modo: ModoImportacao) => Promise<ResultadoImportacao>;
  onApagarAssociacao: (palavra: string) => Promise<void>;
  onApagarTudo: () => Promise<void>;
  podeInstalar?: boolean;
  onInstalar?: () => void;
}

function baixarTexto(nome: string, texto: string, tipoMime: string) {
  const blob = new Blob([texto], { type: tipoMime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function diasEntre(deISODateTime: string, referencia: string): number {
  const de = Date.parse(deISODateTime);
  const ate = Date.parse(`${referencia}T12:00:00Z`);
  return Math.floor((ate - de) / 86_400_000);
}

export function Ajustes({
  transacoes,
  aprendidas,
  ultimoBackupEm,
  referencia,
  onExportarJson,
  onExportarCsv,
  onImportar,
  onApagarAssociacao,
  onApagarTudo,
  podeInstalar,
  onInstalar,
}: Propriedades) {
  const prefixo = useId();
  const [arquivoTexto, setArquivoTexto] = useState<string | null>(null);
  const [nomeArquivo, setNomeArquivo] = useState('');
  const [errosArquivo, setErrosArquivo] = useState<string[]>([]);
  const [contagensArquivo, setContagensArquivo] = useState<{
    transacoes: number;
    metas: number;
    aprendidas: number;
  } | null>(null);
  const [modo, setModo] = useState<ModoImportacao>('juntar');
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [confirmandoApagarTudo, setConfirmandoApagarTudo] = useState(false);
  const [confirmandoAssociacao, setConfirmandoAssociacao] = useState<string | null>(null);

  const associacoes = useMemo(
    () =>
      Object.entries(aprendidas).sort(([a], [b]) => a.localeCompare(b, 'pt-BR')),
    [aprendidas],
  );

  const precisaLembreteBackup = useMemo(() => {
    if (transacoes.length === 0) return false;
    const ultimo = ultimoBackupEm ? Date.parse(ultimoBackupEm) : null;
    const temRegistroNovo =
      ultimo === null ||
      transacoes.some(
        (t) => Date.parse(t.atualizadaEm) > ultimo || Date.parse(t.criadaEm) > ultimo,
      );
    if (!temRegistroNovo) return false;
    return ultimo === null || diasEntre(ultimoBackupEm!, referencia) > 14;
  }, [transacoes, ultimoBackupEm, referencia]);

  async function aoEscolherArquivo(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    setMensagem(null);
    setErrosArquivo([]);
    setContagensArquivo(null);
    setArquivoTexto(null);
    if (!arquivo) return;

    const texto = await arquivo.text();
    let desconhecido: unknown;
    try {
      desconhecido = JSON.parse(texto) as unknown;
    } catch {
      setErrosArquivo(['Não consegui ler este arquivo. É um backup JSON do sobra? Nada foi alterado.']);
      return;
    }
    const validacao = validarBackup(desconhecido);
    if (!validacao.ok || !validacao.backup) {
      setErrosArquivo([
        'Este arquivo não é um backup válido do sobra. Nada foi alterado.',
        ...validacao.erros,
      ]);
      return;
    }
    setArquivoTexto(texto);
    setNomeArquivo(arquivo.name);
    setContagensArquivo({
      transacoes: validacao.backup.transacoes.length,
      metas: validacao.backup.metas.length,
      aprendidas: validacao.backup.aprendidas.length,
    });
  }

  async function confirmarImportacao() {
    if (!arquivoTexto) return;
    try {
      const resultado = await onImportar(arquivoTexto, modo);
      setMensagem(
        `Backup importado: ${resultado.transacoes} transação(ões), ${resultado.metas} meta(s) e ${resultado.aprendidas} categoria(s) aprendida(s) — modo ${modo === 'juntar' ? 'juntar com os dados atuais' : 'substituir os dados atuais'}.`,
      );
      setArquivoTexto(null);
      setContagensArquivo(null);
      setNomeArquivo('');
    } catch (erro) {
      setErrosArquivo([
        erro instanceof Error ? erro.message : 'Não foi possível importar. Nada foi alterado.',
      ]);
    }
  }

  async function apagarTudo() {
    await onApagarTudo();
    setConfirmandoApagarTudo(false);
    setMensagem('Todos os dados do sobra foram apagados deste navegador.');
  }

  return (
    <section aria-label="Ajustes">
      <h1>Ajustes</h1>

      {precisaLembreteBackup && (
        <p className="alerta-backup" role="status">
          Faz tempo que você não faz backup. Seus registros atuais estão só
          neste navegador — exporte um backup abaixo para guardá-los em segurança.
        </p>
      )}

      <h2>Backup</h2>
      <p>
        Último backup:{' '}
        {ultimoBackupEm
          ? `${formatarData(ultimoBackupEm.slice(0, 10))} (${ultimoBackupEm.slice(11, 16)})`
          : 'nenhum ainda.'}{' '}
        Registros atuais: {transacoes.length}.
      </p>
      <div className="formulario-acoes">
        <button
          type="button"
          className="botao primario"
          onClick={() =>
            void onExportarJson().then(({ nome, texto }) =>
              baixarTexto(nome, texto, 'application/json'),
            )
          }
        >
          Exportar backup (JSON)
        </button>
        <button
          type="button"
          className="botao"
          onClick={() =>
            void onExportarCsv().then(({ nome, texto }) =>
              baixarTexto(nome, texto, 'text/csv;charset=utf-8'),
            )
          }
        >
          Exportar planilha (CSV)
        </button>
      </div>

      <div className="campo" style={{ marginTop: 16 }}>
        <label htmlFor={`${prefixo}-arquivo`}>Importar backup (JSON)</label>
        <input
          id={`${prefixo}-arquivo`}
          type="file"
          accept=".json,application/json"
          onChange={(e) => void aoEscolherArquivo(e)}
        />
      </div>

      {errosArquivo.length > 0 && (
        <div className="erro" role="alert">
          {errosArquivo.map((erro) => (
            <p key={erro}>{erro}</p>
          ))}
        </div>
      )}

      {contagensArquivo && (
        <div className="painel-importacao">
          <p>
            Arquivo “{nomeArquivo}” válido: {contagensArquivo.transacoes} transação(ões),{' '}
            {contagensArquivo.metas} meta(s), {contagensArquivo.aprendidas} categoria(s)
            aprendida(s).
          </p>
          <fieldset>
            <legend>Como importar?</legend>
            <label>
              <input
                type="radio"
                name="modo-importacao"
                checked={modo === 'juntar'}
                onChange={() => setModo('juntar')}
              />{' '}
              Juntar com os dados atuais (registros repetidos ganham um novo código, nada se perde)
            </label>
            <label>
              <input
                type="radio"
                name="modo-importacao"
                checked={modo === 'substituir'}
                onChange={() => setModo('substituir')}
              />{' '}
              Substituir tudo pelo backup (apaga os registros atuais)
            </label>
          </fieldset>
          <button type="button" className="botao primario" onClick={() => void confirmarImportacao()}>
            Confirmar importação
          </button>
        </div>
      )}

      {mensagem && (
        <p className="mensagem-ok" role="status">
          {mensagem}
        </p>
      )}

      <h2>Categorias</h2>
      <p>
        <strong>Despesas:</strong> {CATEGORIAS_DESPESA.join(', ')}.
      </p>
      <p>
        <strong>Receitas:</strong> {CATEGORIAS_RECEITA.join(', ')}.
      </p>
      <p>
        Quando você corrige uma categoria, o sobra memoriza a palavra para os
        próximos registros:
      </p>
      {associacoes.length === 0 ? (
        <p className="vazio">Nenhuma associação aprendida ainda.</p>
      ) : (
        <ul className="lista-associacoes">
          {associacoes.map(([palavra, categoria]) => (
            <li key={palavra}>
              <span>
                “{palavra}” → {categoria}
              </span>
              {confirmandoAssociacao === palavra ? (
                <>
                  <button
                    type="button"
                    className="botao pequeno perigo"
                    onClick={() => {
                      setConfirmandoAssociacao(null);
                      void onApagarAssociacao(palavra);
                    }}
                  >
                    Sim, esquecer
                  </button>
                  <button
                    type="button"
                    className="botao pequeno"
                    onClick={() => setConfirmandoAssociacao(null)}
                  >
                    Não
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="botao pequeno"
                  onClick={() => setConfirmandoAssociacao(palavra)}
                  aria-label={`Esquecer associação ${palavra}`}
                >
                  Esquecer
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <h2>Instalar o app</h2>
      <p>
        Instalar o sobra na tela inicial deixa seus dados mais seguros (o
        navegador trata melhor o armazenamento de apps instalados). No Android,
        use “Instalar app” quando o navegador oferecer. No iPhone, toque em
        Compartilhar → Adicionar à Tela de Início.
      </p>
      {podeInstalar && onInstalar && (
        <button type="button" className="botao primario" onClick={onInstalar}>
          Instalar o sobra agora
        </button>
      )}

      <h2>Privacidade</h2>
      <p>
        Seus dados ficam apenas neste navegador, neste aparelho. Eles não são
        enviados para nenhum servidor, não sincronizam entre aparelhos e não
        são compartilhados com terceiros. Se você limpar os dados do navegador,
        os registros podem ser perdidos — por isso recomendamos fazer backup
        regularmente e instalar o app.
      </p>

      <h2>Apagar tudo</h2>
      <p>
        Apaga todas as transações, metas e configurações do sobra deste
        navegador. Essa ação não tem volta. Se quiser manter uma cópia, exporte
        um backup antes.
      </p>
      {confirmandoApagarTudo ? (
        <div className="painel-perigo">
          <p>
            <strong>Tem certeza?</strong> Todos os registros serão apagados
            deste navegador.
          </p>
          <div className="formulario-acoes">
            <button type="button" className="botao perigo" onClick={() => void apagarTudo()}>
              Apagar tudo mesmo
            </button>
            <button
              type="button"
              className="botao"
              onClick={() => setConfirmandoApagarTudo(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="botao perigo"
          onClick={() => setConfirmandoApagarTudo(true)}
        >
          Apagar todos os dados
        </button>
      )}
    </section>
  );
}
