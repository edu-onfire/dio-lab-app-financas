import { describe, expect, it } from 'vitest';

import { formatarCentavos } from './dinheiro';
import {
  faixaPadrao,
  gerarResumoTexto,
  resumoRelatorio,
} from './relatorios';
import type { Transacao } from './tipos';

let contador = 0;
function transacao(parcial: Partial<Transacao>): Transacao {
  contador += 1;
  return {
    id: `r${contador}`,
    tipo: 'despesa',
    valorCentavos: 1000,
    categoria: 'Mercado',
    descricao: 'teste',
    data: '2026-03-10',
    metaId: null,
    criadaEm: '2026-03-10T10:00:00',
    atualizadaEm: '2026-03-10T10:00:00',
    ...parcial,
  };
}

const LISTA: Transacao[] = [
  transacao({ tipo: 'receita', categoria: 'Salário', valorCentavos: 250000, data: '2026-03-05' }),
  transacao({ categoria: 'Mercado', valorCentavos: 15000, data: '2026-03-06' }),
  transacao({ categoria: 'Transporte', valorCentavos: 5000, data: '2026-03-07' }),
  transacao({ tipo: 'aporte', categoria: 'Aporte', valorCentavos: 10000, metaId: 'm1', data: '2026-03-08' }),
  transacao({ categoria: 'Mercado', valorCentavos: 3000, data: '2026-02-10' }),
  transacao({ categoria: 'Mercado', valorCentavos: 10000, data: '2026-01-15' }),
];

describe('resumo do relatório', () => {
  it('totais do mês, sem contar aporte como despesa', () => {
    const resumo = resumoRelatorio(LISTA, {
      de: '2026-03-01',
      ate: '2026-03-18',
      categoria: 'todas',
    });
    expect(resumo.receitasCentavos).toBe(250000);
    expect(resumo.despesasCentavos).toBe(20000);
    expect(resumo.saldoCentavos).toBe(230000);
    expect(resumo.porCategoria[0]).toEqual({ categoria: 'Mercado', totalCentavos: 15000 });
  });

  it('filtro por categoria vale para totais e evolução', () => {
    const resumo = resumoRelatorio(LISTA, {
      de: '2026-01-01',
      ate: '2026-03-18',
      categoria: 'Mercado',
    });
    expect(resumo.despesasCentavos).toBe(28000);
    expect(resumo.receitasCentavos).toBe(0);
    expect(resumo.evolucao.map((e) => e.mes)).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(resumo.evolucao[0]?.despesasCentavos).toBe(10000);
  });

  it('evolução preenche meses sem movimento com zero', () => {
    const resumo = resumoRelatorio(LISTA, {
      de: '2025-11-01',
      ate: '2026-03-31',
      categoria: 'todas',
    });
    expect(resumo.evolucao).toHaveLength(5);
    expect(resumo.evolucao[0]?.despesasCentavos).toBe(0);
    expect(resumo.evolucao[4]?.saldoCentavos).toBe(230000);
  });
});

describe('faixas padrão', () => {
  it('este mês, mês passado (virada de ano) e últimos 3 meses', () => {
    expect(faixaPadrao('este-mes', '2026-03-18')).toEqual({ de: '2026-03-01', ate: '2026-03-18' });
    expect(faixaPadrao('mes-passado', '2026-01-15')).toEqual({ de: '2025-12-01', ate: '2025-12-31' });
    expect(faixaPadrao('ultimos-3-meses', '2026-03-18')).toEqual({ de: '2026-01-01', ate: '2026-03-18' });
    expect(faixaPadrao('ultimos-3-meses', '2026-01-15')).toEqual({ de: '2025-11-01', ate: '2026-01-15' });
  });
});

describe('resumo em texto', () => {
  it('menciona totais, maior categoria e comparação com o período anterior', () => {
    const texto = gerarResumoTexto(LISTA, {
      de: '2026-03-01',
      ate: '2026-03-31',
      categoria: 'Mercado',
    });
    expect(texto).toContain(formatarCentavos(15000));
    expect(texto).toContain('Mercado');
    expect(texto).toContain('período anterior');
  });
});
