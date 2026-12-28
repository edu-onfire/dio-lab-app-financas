import { describe, expect, it } from 'vitest';

import {
  completarPendente,
  interpretarSimNao,
  pendenteDe,
  responderPergunta,
} from './conversa';
import { interpretarFrase } from './interpretar';
import type { Transacao } from './tipos';

const REFERENCIA = '2026-03-18';

describe('completar registro pendente', () => {
  it('"gastei no mercado" + "40" → transação completa', () => {
    const pendente = pendenteDe(interpretarFrase('gastei no mercado', REFERENCIA));
    expect(pendente?.campo).toBe('valor');
    if (!pendente || pendente.campo !== 'valor') throw new Error('pendente inválido');

    const r = completarPendente(pendente, '40', REFERENCIA);
    expect(r).toMatchObject({
      kind: 'transacao',
      valorCentavos: 4000,
      categoria: 'Mercado',
      descricao: 'mercado',
      data: '2026-03-18',
    });
  });

  it('"50 reais" + "uber" → transação com a descrição respondida', () => {
    const pendente = pendenteDe(interpretarFrase('50 reais', REFERENCIA));
    expect(pendente?.campo).toBe('descricao');
    if (!pendente || pendente.campo !== 'descricao') throw new Error('pendente inválido');

    const r = completarPendente(pendente, 'uber', REFERENCIA);
    expect(r).toMatchObject({
      kind: 'transacao',
      valorCentavos: 5000,
      categoria: 'Transporte',
      descricao: 'uber',
    });
  });

  it('resposta só com número não completa quem faltava descrição', () => {
    const pendente = pendenteDe(interpretarFrase('50 reais', REFERENCIA));
    if (!pendente || pendente.campo !== 'descricao') throw new Error('pendente inválido');
    expect(completarPendente(pendente, '30', REFERENCIA)).toBeNull();
  });

  it('aporte sem meta + nome respondido → aporte', () => {
    const pendente = pendenteDe(interpretarFrase('guardei 100', REFERENCIA));
    expect(pendente?.campo).toBe('meta');
    if (!pendente || pendente.campo !== 'meta') throw new Error('pendente inválido');

    const r = completarPendente(pendente, 'viagem', REFERENCIA);
    expect(r).toMatchObject({ kind: 'aporte', valorCentavos: 10000, metaNome: 'viagem' });
  });
});

describe('sim/não para um gasto por vez', () => {
  it.each([
    ['sim', true],
    ['ok', true],
    ['não', false],
    ['pular', false],
    ['talvez', null],
  ])('%s → %s', (texto, esperado) => {
    expect(interpretarSimNao(texto)).toBe(esperado);
  });
});

const TRANSACOES: Transacao[] = [
  {
    id: '1', tipo: 'despesa', valorCentavos: 3000, categoria: 'Transporte',
    descricao: 'uber', data: '2026-03-17', metaId: null,
    criadaEm: '2026-03-17T10:00:00', atualizadaEm: '2026-03-17T10:00:00',
  },
  {
    id: '2', tipo: 'despesa', valorCentavos: 2000, categoria: 'Alimentação',
    descricao: 'almoço', data: '2026-03-18', metaId: null,
    criadaEm: '2026-03-18T10:00:00', atualizadaEm: '2026-03-18T10:00:00',
  },
  {
    id: '3', tipo: 'receita', valorCentavos: 250000, categoria: 'Salário',
    descricao: 'salário', data: '2026-03-05', metaId: null,
    criadaEm: '2026-03-05T10:00:00', atualizadaEm: '2026-03-05T10:00:00',
  },
  {
    id: '4', tipo: 'aporte', valorCentavos: 10000, categoria: 'Aporte',
    descricao: 'viagem', data: '2026-03-18', metaId: 'm1',
    criadaEm: '2026-03-18T10:00:00', atualizadaEm: '2026-03-18T10:00:00',
  },
];

describe('responder perguntas', () => {
  it('total gasto com a categoria no mês', () => {
    const texto = responderPergunta('gasto', 'Transporte', 'este-mes', TRANSACOES, REFERENCIA);
    expect(texto).toContain('R$');
    expect(texto).toContain('30,00');
    expect(texto).toContain('Transporte');
  });

  it('saldo do mês = receitas − despesas, sem contar aporte', () => {
    const texto = responderPergunta('saldo', undefined, 'este-mes', TRANSACOES, REFERENCIA);
    expect(texto).toContain('2.450,00');
  });

  it('período filtra as transações', () => {
    const ontem = responderPergunta('gasto', undefined, 'ontem', TRANSACOES, REFERENCIA);
    expect(ontem).toContain('30,00');
    const hoje = responderPergunta('gasto', undefined, 'hoje', TRANSACOES, REFERENCIA);
    expect(hoje).toContain('20,00');
  });
});
