import { describe, expect, it } from 'vitest';

import { interpretarFrase } from './interpretar';

const REFERENCIA = '2026-03-18'; // quarta-feira, 18/03/2026

interface CasoExtra {
  frase: string;
  esperado: Record<string, unknown>;
}

/**
 * Frases variadas além das obrigatórias: gírias, falta de acento, erros comuns.
 * Contagem conferida no último teste deste arquivo (mínimo de 25).
 */
const CASOS: CasoExtra[] = [
  { frase: 'gastei 20 conto no onibus', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 2000, categoria: 'Transporte', data: '2026-03-18' } },
  { frase: 'uber 25,50 ontem', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 2550, categoria: 'Transporte', data: '2026-03-17' } },
  { frase: 'comprei um lanche por 22 reais', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 2200, categoria: 'Alimentação', data: '2026-03-18' } },
  { frase: 'gastei R$ 89,90 na farmacia', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 8990, categoria: 'Saúde', data: '2026-03-18' } },
  { frase: 'ganhei 300 no freela ontem', esperado: { kind: 'transacao', tipo: 'receita', valorCentavos: 30000, categoria: 'Renda extra', data: '2026-03-17' } },
  { frase: 'recebi um pix de 150 pelo freela', esperado: { kind: 'transacao', tipo: 'receita', valorCentavos: 15000, categoria: 'Renda extra', data: '2026-03-18' } },
  { frase: 'paguei 200 de gasolina segunda', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 20000, categoria: 'Transporte', data: '2026-03-16' } },
  { frase: 'aluguel 1100 dia 10', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 110000, categoria: 'Moradia', data: '2026-03-10' } },
  { frase: 'gastei 45 no mercado dia 20', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 4500, categoria: 'Mercado', data: '2026-02-20' } },
  { frase: 'jantar 60 sabado', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 6000, categoria: 'Alimentação', data: '2026-03-14' } },
  { frase: 'gastei 12 reais de passagem ontem', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 1200, categoria: 'Transporte', data: '2026-03-17' } },
  { frase: 'comprei tenis 299', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 29900, categoria: 'Compras', data: '2026-03-18' } },
  { frase: 'paguei assinatura do streaming 39,90', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 3990, categoria: 'Assinaturas', data: '2026-03-18' } },
  { frase: 'gastei 500 no curso de ingles', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 50000, categoria: 'Educação', data: '2026-03-18' } },
  { frase: 'recebi meu salario 3200 dia 5', esperado: { kind: 'transacao', tipo: 'receita', valorCentavos: 320000, categoria: 'Salário', data: '2026-03-05' } },
  { frase: 'guardei 50 reais para o carro', esperado: { kind: 'aporte', valorCentavos: 5000, metaNome: 'carro', data: '2026-03-18' } },
  { frase: 'depositei 200 na meta viagem', esperado: { kind: 'aporte', valorCentavos: 20000, metaNome: 'viagem', data: '2026-03-18' } },
  { frase: 'quanto gastei com saude este mes?', esperado: { kind: 'pergunta', metrica: 'gasto', categoria: 'Saúde', periodo: 'este-mes' } },
  { frase: 'quanto recebi de salario mes passado?', esperado: { kind: 'pergunta', metrica: 'receita', categoria: 'Salário', periodo: 'mes-passado' } },
  { frase: 'paguei a conta de luz 180', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 18000, categoria: 'Moradia', data: '2026-03-18' } },
  { frase: 'gastei 8 no cafe da manha', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 800, categoria: 'Alimentação', data: '2026-03-18' } },
  { frase: 'comprei remedio por 34,90 na drogaria', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 3490, categoria: 'Saúde', data: '2026-03-18' } },
  { frase: 'uber de 19 conto', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 1900, categoria: 'Transporte', data: '2026-03-18' } },
  { frase: 'ontem gastei 77 no churrasco', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 7700, categoria: 'Alimentação', data: '2026-03-17' } },
  { frase: '2 mil de aluguel', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 200000, categoria: 'Moradia', data: '2026-03-18' } },
  { frase: 'não paguei 100 na conta de luz', esperado: { kind: 'negado' } },
  { frase: 'gastei no uber', esperado: { kind: 'faltando', campo: 'valor', categoria: 'Transporte' } },
  { frase: '100 conto', esperado: { kind: 'faltando', campo: 'descricao', valorCentavos: 10000 } },
  { frase: 'almoço 30 e cinema 40', esperado: { kind: 'varios-valores' } },
  { frase: 'gastei 15 pila no lanche', esperado: { kind: 'transacao', tipo: 'despesa', valorCentavos: 1500, categoria: 'Alimentação', data: '2026-03-18' } },
];

describe('frases extras variadas', () => {
  it.each(CASOS)('$frase', ({ frase, esperado }) => {
    expect(interpretarFrase(frase, REFERENCIA)).toMatchObject(esperado);
  });

  it('tem pelo menos 25 frases extras', () => {
    expect(CASOS.length).toBeGreaterThanOrEqual(25);
  });
});
