import { describe, expect, it } from 'vitest';

import type { ResultadoInterpretacao } from './interpretar';
import { interpretarFrase, valorParaCentavos } from './interpretar';

const REFERENCIA = '2026-03-18'; // quarta-feira, 18/03/2026

function esperarTransacao(resultado: ResultadoInterpretacao) {
  if (resultado.kind !== 'transacao') {
    throw new Error(`Esperava transação, veio: ${JSON.stringify(resultado)}`);
  }
  return resultado;
}

describe('frases obrigatórias (PROMPT.md, seção 9.1)', () => {
  it.each([
    {
      frase: 'gastei 32,50 no almoço ontem',
      tipo: 'despesa',
      valorCentavos: 3250,
      categoria: 'Alimentação',
      data: '2026-03-17',
      descricaoContem: 'almoço',
    },
    {
      frase: 'uber 18',
      tipo: 'despesa',
      valorCentavos: 1800,
      categoria: 'Transporte',
      data: '2026-03-18',
      descricaoContem: 'uber',
    },
    {
      frase: 'paguei R$ 1.200,00 de aluguel dia 5',
      tipo: 'despesa',
      valorCentavos: 120000,
      categoria: 'Moradia',
      data: '2026-03-05',
      descricaoContem: 'aluguel',
    },
    {
      frase: 'recebi 2500 de salário',
      tipo: 'receita',
      valorCentavos: 250000,
      categoria: 'Salário',
      data: '2026-03-18',
      descricaoContem: 'salário',
    },
    {
      frase: 'mercado 150.75 anteontem',
      tipo: 'despesa',
      valorCentavos: 15075,
      categoria: 'Mercado',
      data: '2026-03-16',
      descricaoContem: 'mercado',
    },
    {
      frase: 'comprei 2 pizzas por 80 reais',
      tipo: 'despesa',
      valorCentavos: 8000,
      categoria: 'Alimentação',
      data: '2026-03-18',
      descricaoContem: 'pizza',
    },
    {
      frase: 'farmácia 45 segunda',
      tipo: 'despesa',
      valorCentavos: 4500,
      categoria: 'Saúde',
      data: '2026-03-16',
      descricaoContem: 'farmácia',
    },
    {
      frase: 'gastei 30 no cinema dia 25',
      tipo: 'despesa',
      valorCentavos: 3000,
      categoria: 'Lazer',
      data: '2026-02-25',
      descricaoContem: 'cinema',
    },
    {
      frase: '1,5 mil de aluguel',
      tipo: 'despesa',
      valorCentavos: 150000,
      categoria: 'Moradia',
      data: '2026-03-18',
      descricaoContem: 'aluguel',
    },
  ])('$frase', ({ frase, tipo, valorCentavos, categoria, data, descricaoContem }) => {
    const r = esperarTransacao(interpretarFrase(frase, REFERENCIA));
    expect(r.tipo).toBe(tipo);
    expect(r.valorCentavos).toBe(valorCentavos);
    expect(r.categoria).toBe(categoria);
    expect(r.data).toBe(data);
    expect(r.descricao.toLowerCase()).toContain(descricaoContem);
  });

  it('aporte em meta: guardei 100 para a viagem', () => {
    const r = interpretarFrase('guardei 100 para a viagem', REFERENCIA);
    expect(r).toMatchObject({
      kind: 'aporte',
      valorCentavos: 10000,
      metaNome: 'viagem',
      data: '2026-03-18',
    });
  });

  it('pergunta não registra: quanto gastei com transporte este mês?', () => {
    const r = interpretarFrase('quanto gastei com transporte este mês?', REFERENCIA);
    expect(r).toMatchObject({
      kind: 'pergunta',
      metrica: 'gasto',
      categoria: 'Transporte',
      periodo: 'este-mes',
    });
  });

  it('sem valor: gastei no mercado → pergunta o valor', () => {
    const r = interpretarFrase('gastei no mercado', REFERENCIA);
    expect(r).toMatchObject({
      kind: 'faltando',
      campo: 'valor',
      categoria: 'Mercado',
    });
  });

  it('sem descrição: 50 reais → pergunta com o que foi', () => {
    const r = interpretarFrase('50 reais', REFERENCIA);
    expect(r).toMatchObject({
      kind: 'faltando',
      campo: 'descricao',
      valorCentavos: 5000,
    });
  });

  it('dois gastos na mesma frase: pede um de cada vez, sem registrar', () => {
    const r = interpretarFrase('almoço 25 e uber 14', REFERENCIA);
    expect(r.kind).toBe('varios-valores');
    if (r.kind === 'varios-valores') {
      expect(r.trechos).toHaveLength(2);
    }
  });

  it('negada: não gastei 50 no bar → não registra', () => {
    const r = interpretarFrase('não gastei 50 no bar', REFERENCIA);
    expect(r.kind).toBe('negado');
  });
});

describe('valores em centavos', () => {
  it.each([
    ['32,50', false, 3250],
    ['32.50', false, 3250],
    ['1.200,00', false, 120000],
    ['1.200', false, 120000],
    ['18', false, 1800],
    ['2500', false, 250000],
    ['1,5', true, 150000],
    ['2', true, 200000],
    ['150.75', false, 15075],
  ])('%s → %i centavos', (numero, mil, esperado) => {
    expect(valorParaCentavos(numero, mil)).toBe(esperado);
  });
});

describe('categorias', () => {
  it('sem correspondência usa Outros e marca origem padrao', () => {
    const r = esperarTransacao(interpretarFrase('gastei 42 no negócio estranho', REFERENCIA));
    expect(r.categoria).toBe('Outros');
    expect(r.categoriaOrigem).toBe('padrao');
  });

  it('associação aprendida com a correção da pessoa tem prioridade', () => {
    const r = esperarTransacao(
      interpretarFrase('gastei 30 no cinema', REFERENCIA, {
        categoriasAprendidas: { cinema: 'Lazer' },
      }),
    );
    expect(r.categoria).toBe('Lazer');
    expect(r.categoriaOrigem).toBe('aprendida');
  });

  it('ignora acentos e maiúsculas ao classificar', () => {
    const r = esperarTransacao(interpretarFrase('FARMACIA 45 SEGUNDA', REFERENCIA));
    expect(r.categoria).toBe('Saúde');
    expect(r.data).toBe('2026-03-16');
  });
});

describe('datas relativas e viradas', () => {
  it('ontem no dia 1º de janeiro cai no ano anterior', () => {
    const r = esperarTransacao(interpretarFrase('uber 20 ontem', '2026-01-01'));
    expect(r.data).toBe('2025-12-31');
  });

  it('dia maior que hoje no início do mês cai no mês anterior', () => {
    const r = esperarTransacao(interpretarFrase('aluguel 900 dia 31', '2026-03-02'));
    expect(r.data).toBe('2026-02-28');
  });

  it('sem data na frase usa hoje', () => {
    const r = esperarTransacao(interpretarFrase('uber 20', '2026-03-18'));
    expect(r.data).toBe('2026-03-18');
  });
});

describe('frase não entendida', () => {
  it('mostra dois exemplos', () => {
    const r = interpretarFrase('blablabla', REFERENCIA);
    expect(r.kind).toBe('nao-entendido');
    if (r.kind === 'nao-entendido') {
      expect(r.exemplos).toHaveLength(2);
    }
  });
});
