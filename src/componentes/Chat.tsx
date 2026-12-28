import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';

import {
  completarPendente,
  interpretarSimNao,
  pendenteDe,
  responderPergunta,
} from '../lib/conversa';
import type { Pendente } from '../lib/conversa';
import type { Dica } from '../lib/dicas';
import { formatarCentavos, formatarData } from '../lib/dinheiro';
import { extrairValorCentavos, interpretarFrase } from '../lib/interpretar';
import type { ResultadoInterpretacao } from '../lib/interpretar';
import { situacaoMetaTexto } from '../lib/metas';
import { normalizarTexto } from '../lib/normalizar';
import { novoId } from '../lib/repositorio';
import type { Meta, NovaTransacao, Transacao } from '../lib/tipos';
import { CartaoConfirmacao } from './CartaoConfirmacao';

export interface MensagemChat {
  id: string;
  papel: 'usuario' | 'app';
  texto: string;
  transacaoId?: string;
}

interface Propriedades {
  transacoes: readonly Transacao[];
  aprendidas: Readonly<Record<string, string>>;
  referencia: string;
  buscarMetaPorNome: (nome: string) => Meta | undefined;
  onCriarMeta: (dados: Omit<Meta, 'id' | 'criadaEm'>) => Promise<Meta>;
  onAdicionar: (dados: NovaTransacao) => Promise<Transacao>;
  onRemover: (id: string) => Promise<void>;
  onEditarTransacao: (id: string) => void;
  dicaDoDia: Dica | null;
  onDicaExibida: (dica: Dica, referencia: string) => Promise<void>;
}

const SUGESTOES = [
  'gastei 32,50 no almoço ontem',
  'uber 18',
  'recebi 2500 de salário',
  'quanto gastei com transporte este mês?',
] as const;

const TEXTO_INICIAL: MensagemChat = {
  id: 'inicial',
  papel: 'app',
  texto: 'Oi! Escreva um gasto ou uma receita como você falaria, por exemplo: “gastei 32,50 no almoço ontem”. Eu mostro o que entendi e você pode editar ou desfazer.',
};

export function Chat({
  transacoes,
  aprendidas,
  referencia,
  buscarMetaPorNome,
  onCriarMeta,
  onAdicionar,
  onRemover,
  onEditarTransacao,
  dicaDoDia,
  onDicaExibida,
}: Propriedades) {
  const [mensagens, setMensagens] = useState<MensagemChat[]>([TEXTO_INICIAL]);
  const [entrada, setEntrada] = useState('');
  const [pendente, setPendente] = useState<Pendente | null>(null);
  const [trechoAtual, setTrechoAtual] = useState<string | null>(null);
  const [trechosRestantes, setTrechosRestantes] = useState<string[]>([]);
  const [filaAposTrecho, setFilaAposTrecho] = useState<string[]>([]);

  const falar = useCallback((texto: string, transacaoId?: string) => {
    setMensagens((anteriores) => [
      ...anteriores,
      { id: novoId(), papel: 'app', texto, transacaoId },
    ]);
  }, []);

  const dicaExibidaRef = useRef(false);
  useEffect(() => {
    if (!dicaDoDia || dicaExibidaRef.current) return;
    dicaExibidaRef.current = true;
    falar(
      `Dica do Agente Financeiro: ${dicaDoDia.texto} ${dicaDoDia.acao}`,
    );
    void onDicaExibida(dicaDoDia, referencia);
  }, [dicaDoDia, referencia, onDicaExibida, falar]);

  function textoDoTrecho(trecho: string): { resumo: string; resultado: ResultadoInterpretacao } {
    const resultado = interpretarFrase(trecho, referencia, {
      categoriasAprendidas: aprendidas,
    });
    if (resultado.kind === 'transacao') {
      const rotulo = resultado.tipo === 'receita' ? 'Receita' : 'Despesa';
      return {
        resumo: `${rotulo} de ${formatarCentavos(resultado.valorCentavos)} em ${resultado.categoria} (${resultado.descricao}).`,
        resultado,
      };
    }
    return { resumo: `“${trecho}”.`, resultado };
  }

  function perguntarProximoTrecho(trechos: string[]) {
    const [primeiro, ...resto] = trechos;
    if (primeiro === undefined) {
      setTrechoAtual(null);
      setTrechosRestantes([]);
      falar('Pronto! Registrei um por vez, como você escreveu.');
      return;
    }
    setTrechoAtual(primeiro);
    setTrechosRestantes(resto);
    const { resumo } = textoDoTrecho(primeiro);
    falar(`Um de cada vez: ${resumo} Responda “sim” para registrar ou “não” para pular.`);
  }

  /** Retorna true quando criou uma pergunta pendente (faltando informação). */
  async function processarResultado(
    resultado: ResultadoInterpretacao,
  ): Promise<boolean> {
    switch (resultado.kind) {
      case 'transacao': {
        const criada = await onAdicionar({
          tipo: resultado.tipo,
          valorCentavos: resultado.valorCentavos,
          categoria: resultado.categoria,
          descricao: resultado.descricao,
          data: resultado.data,
          metaId: null,
        });
        const rotulo = resultado.tipo === 'receita' ? 'Receita registrada' : 'Despesa registrada';
        falar(
          `${rotulo}: ${formatarCentavos(resultado.valorCentavos)} em ${resultado.categoria}, dia ${formatarData(resultado.data)}.`,
          criada.id,
        );
        return false;
      }
      case 'aporte': {
        const meta = buscarMetaPorNome(resultado.metaNome);
        if (!meta) {
          setPendente({
            campo: 'criar-meta',
            metaNome: resultado.descricao,
            valorCentavos: resultado.valorCentavos,
            data: resultado.data,
          });
          falar(
            `Ainda não existe uma meta chamada “${resultado.descricao}”. Quer criar uma meta para juntar dinheiro para isso? Diga o valor total dela (por exemplo, 1000) ou responda “sem valor” para eu criar com o valor total igual a este aporte (${formatarCentavos(resultado.valorCentavos)}) — você pode editar depois em Metas.`,
          );
          return false;
        }
        const criada = await onAdicionar({
          tipo: 'aporte',
          valorCentavos: resultado.valorCentavos,
          categoria: 'Aporte',
          descricao: meta.nome,
          data: resultado.data,
          metaId: meta.id,
        });
        falar(
          `Aporte de ${formatarCentavos(resultado.valorCentavos)} na meta “${meta.nome}” registrado.`,
          criada.id,
        );
        return false;
      }
      case 'pergunta': {
        if (resultado.metrica === 'meta') {
          if (!resultado.metaNome) {
            falar('Qual meta você quer saber? Por exemplo: “como está a meta da viagem?”.');
            return false;
          }
          const meta = buscarMetaPorNome(resultado.metaNome);
          falar(
            meta
              ? situacaoMetaTexto(meta, transacoes, referencia)
              : `Não encontrei uma meta chamada “${resultado.metaNome}”. Você pode criar uma na tela Metas.`,
          );
          return false;
        }
        falar(
          responderPergunta(
            resultado.metrica,
            resultado.categoria,
            resultado.periodo,
            transacoes,
            referencia,
          ),
        );
        return false;
      }
      case 'faltando': {
        const novoPendente = pendenteDe(resultado);
        setPendente(novoPendente);
        if (resultado.campo === 'valor') {
          falar(`Quanto foi ${resultado.descricao ?? 'isso'}?`);
        } else if (resultado.campo === 'descricao') {
          const verbo = resultado.tipo === 'receita' ? 'recebeu' : 'gastou';
          falar(
            `Com o que você ${verbo} ${resultado.valorCentavos !== undefined ? formatarCentavos(resultado.valorCentavos) : ''}?`,
          );
        } else {
          falar('Para qual meta é esse valor?');
        }
        return true;
      }
      case 'varios-valores': {
        perguntarProximoTrecho(resultado.trechos);
        return false;
      }
      case 'negado': {
        falar('Entendi, não registrei nada.');
        return false;
      }
      case 'nao-entendido': {
        falar(
          `Não consegui entender ainda. Tente algo como: “${resultado.exemplos[0]}” ou “${resultado.exemplos[1]}”.`,
        );
        return false;
      }
    }
  }

  async function enviarTexto(bruto: string) {
    const texto = bruto.trim();
    if (!texto) return;
    setMensagens((anteriores) => [
      ...anteriores,
      { id: novoId(), papel: 'usuario', texto },
    ]);
    setEntrada('');

    // Um por vez: a resposta confirma ou pula o trecho apresentado.
    if (trechoAtual !== null) {
      const decisao = interpretarSimNao(texto);
      if (decisao === null) {
        falar('Responda “sim” para registrar ou “não” para pular.');
        return;
      }
      const atual = trechoAtual;
      const resto = [...trechosRestantes];
      setTrechoAtual(null);
      setTrechosRestantes([]);
      if (!decisao) {
        falar('Pulei esse.');
        if (resto.length > 0) perguntarProximoTrecho(resto);
        else falar('Pronto! Era isso que tinha na frase.');
        return;
      }
      const resultado = interpretarFrase(atual, referencia, {
        categoriasAprendidas: aprendidas,
      });
      const criouPendente = await processarResultado(resultado);
      if (criouPendente) {
        setFilaAposTrecho(resto);
      } else if (resto.length > 0) {
        perguntarProximoTrecho(resto);
      } else {
        falar('Pronto! Era isso que tinha na frase.');
      }
      return;
    }

    if (pendente) {
      if (pendente.campo === 'criar-meta') {
        const valorTotal = extrairValorCentavos(texto);
        const semValor =
          normalizarTexto(texto).includes('sem valor') || interpretarSimNao(texto) === true;
        if (valorTotal === null && !semValor) {
          falar('Diga o valor total da meta (por exemplo, 1000) ou responda “sem valor”.');
          return;
        }
        const metaCriada = await onCriarMeta({
          tipo: 'juntar',
          nome: pendente.metaNome,
          categoria: null,
          valorAlvoCentavos: valorTotal ?? pendente.valorCentavos,
          prazo: null,
        });
        setPendente(null);
        const criada = await onAdicionar({
          tipo: 'aporte',
          valorCentavos: pendente.valorCentavos,
          categoria: 'Aporte',
          descricao: metaCriada.nome,
          data: pendente.data,
          metaId: metaCriada.id,
        });
        falar(
          `Meta “${metaCriada.nome}” criada (${formatarCentavos(metaCriada.valorAlvoCentavos)} no total) e aporte de ${formatarCentavos(pendente.valorCentavos)} registrado.`,
          criada.id,
        );
        const fila = [...filaAposTrecho];
        setFilaAposTrecho([]);
        if (fila.length > 0) perguntarProximoTrecho(fila);
        return;
      }
      const completado = completarPendente(pendente, texto, referencia, aprendidas);
      if (!completado) {
        falar(
          pendente.campo === 'valor'
            ? 'Escreva só o valor, por exemplo 40 ou 32,50.'
            : pendente.campo === 'descricao'
              ? 'Escreva com o que foi, por exemplo mercado ou uber.'
              : 'Escreva o nome da meta, por exemplo viagem.',
        );
        return;
      }
      setPendente(null);
      const fila = [...filaAposTrecho];
      setFilaAposTrecho([]);
      const criouOutroPendente = await processarResultado(completado);
      if (!criouOutroPendente && fila.length > 0) {
        perguntarProximoTrecho(fila);
      }
      return;
    }

    const resultado = interpretarFrase(texto, referencia, {
      categoriasAprendidas: aprendidas,
    });
    await processarResultado(resultado);
  }

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    void enviarTexto(entrada);
  }

  async function desfazer(id: string) {
    await onRemover(id);
    falar('Desfeito. Apaguei esse registro.');
  }

  const porId = new Map(transacoes.map((t) => [t.id, t]));

  return (
    <section aria-label="Conversa">
      <div className="mensagens" aria-live="polite" aria-label="Mensagens da conversa">
        {mensagens.map((mensagem) => (
          <div key={mensagem.id} className={`mensagem ${mensagem.papel}`}>
            <p>{mensagem.texto}</p>
            {mensagem.transacaoId &&
              (porId.get(mensagem.transacaoId) ? (
                <CartaoConfirmacao
                  transacao={porId.get(mensagem.transacaoId)!}
                  onEditar={onEditarTransacao}
                  onDesfazer={(id) => void desfazer(id)}
                />
              ) : (
                <p className="cartao-dica">Registro desfeito ou excluído.</p>
              ))}
          </div>
        ))}
      </div>

      <div className="sugestoes" aria-label="Sugestões de frases">
        {SUGESTOES.map((sugestao) => (
          <button
            key={sugestao}
            type="button"
            className="chip"
            onClick={() => void enviarTexto(sugestao)}
          >
            {sugestao}
          </button>
        ))}
      </div>

      <form className="chat-formulario" onSubmit={aoEnviar}>
        <label htmlFor="entrada-chat" className="visually-hidden">
          Escreva um gasto, uma receita ou uma pergunta
        </label>
        <input
          id="entrada-chat"
          value={entrada}
          onChange={(e) => setEntrada(e.target.value)}
          placeholder="Ex.: gastei 32,50 no almoço ontem"
          autoComplete="off"
        />
        <button type="submit" className="botao primario">
          Enviar
        </button>
      </form>
    </section>
  );
}
