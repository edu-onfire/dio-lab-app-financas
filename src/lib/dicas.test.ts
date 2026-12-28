import { describe, expect, it } from 'vitest';

import { escolherDicaDoDia, gerarDicas } from './dicas';
import type { Meta, Transacao } from './tipos';

const REFERENCIA = '2026-03-18'; // quarta-feira

let contador = 0;
function transacao(parcial: Partial<Transacao>): Transacao {
  contador += 1;
  return {
    id: `t${contador}`,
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

const META_LIMITE: Meta = {
  id: 'm1', tipo: 'limite', nome: 'Mercado do mês', categoria: 'Mercado',
  valorAlvoCentavos: 60000, prazo: null, criadaEm: '2026-03-01T10:00:00',
};

function chaves(lista: Transacao[], metas: Meta[] = []): string[] {
  return gerarDicas(lista, metas, REFERENCIA).map((d) => d.chave);
}

describe('regra 1 — categoria subiu ≥20% e ≥R$ 30', () => {
  const base = [
    transacao({ categoria: 'Mercado', valorCentavos: 10000, data: '2026-03-10' }),
    transacao({ categoria: 'Mercado', valorCentavos: 10000, data: '2026-02-10' }),
  ];

  it('acima dos dois limites: dispara e mostra os números', () => {
    const lista = [...base, transacao({ categoria: 'Mercado', valorCentavos: 3000, data: '2026-03-12' })];
    const dicas = gerarDicas(lista, [], REFERENCIA);
    const dica = dicas.find((d) => d.regra === 1);
    expect(dica).toBeDefined();
    expect(dica?.texto).toContain('130,00');
    expect(dica?.texto).toContain('100,00');
    expect(dica?.acao.length).toBeGreaterThan(0);
  });

  it('sobe 25% mas menos de R$ 30: não dispara', () => {
    const lista = [
      transacao({ categoria: 'Mercado', valorCentavos: 8000, data: '2026-03-10' }),
      transacao({ categoria: 'Mercado', valorCentavos: 10000, data: '2026-02-10' }),
    ];
    expect(chaves(lista)).not.toContain('categoria-subiu:Mercado');
  });

  it('sobe mais de R$ 30 mas menos de 20%: não dispara', () => {
    const lista = [
      transacao({ categoria: 'Mercado', valorCentavos: 19500, data: '2026-03-10' }),
      transacao({ categoria: 'Mercado', valorCentavos: 17000, data: '2026-02-10' }),
    ];
    expect(chaves(lista)).not.toContain('categoria-subiu:Mercado');
  });

  it('compara só o mesmo período: dia depois da referência no mês passado não conta', () => {
    const lista = [
      transacao({ categoria: 'Mercado', valorCentavos: 10000, data: '2026-03-10' }),
      transacao({ categoria: 'Mercado', valorCentavos: 5000, data: '2026-02-25' }),
    ];
    // Sem base no mesmo período de fevereiro, não há comparação a fazer.
    expect(chaves(lista)).not.toContain('categoria-subiu:Mercado');
  });
});

describe('regra 2 — limite a 80% ou 100%', () => {
  it('79% não dispara; 80% dispara (atenção); 100% dispara (estourado)', () => {
    const com = (valor: number) => [transacao({ valorCentavos: valor, data: '2026-03-10' })];
    expect(chaves(com(47400), [META_LIMITE])).not.toEqual(
      expect.arrayContaining(['limite:m1:80']),
    );
    expect(chaves(com(48000), [META_LIMITE])).toContain('limite:m1:80');
    expect(chaves(com(60000), [META_LIMITE])).toContain('limite:m1:100');
    expect(chaves(com(75000), [META_LIMITE])).toContain('limite:m1:100');
  });
});

describe('regra 3 — categoria > 35% das despesas do mês', () => {
  it('36% com 5 despesas dispara; 35% exato não; Moradia é excluída', () => {
    const lista = [
      transacao({ categoria: 'Lazer', valorCentavos: 3600, data: '2026-03-10' }),
      ...Array.from({ length: 2 }, () =>
        transacao({ categoria: 'Mercado', valorCentavos: 1600, data: '2026-03-10' }),
      ),
      ...Array.from({ length: 2 }, () =>
        transacao({ categoria: 'Transporte', valorCentavos: 1600, data: '2026-03-10' }),
      ),
    ];
    // Lazer = 3600 / 10000 = 36% (as outras ficam em 32%)
    expect(chaves(lista)).toContain('concentracao:Lazer');

    const exato = [
      transacao({ categoria: 'Lazer', valorCentavos: 3500, data: '2026-03-10' }),
      ...Array.from({ length: 2 }, () =>
        transacao({ categoria: 'Mercado', valorCentavos: 1625, data: '2026-03-10' }),
      ),
      ...Array.from({ length: 2 }, () =>
        transacao({ categoria: 'Transporte', valorCentavos: 1625, data: '2026-03-10' }),
      ),
    ];
    expect(chaves(exato)).not.toContain('concentracao:Lazer');

    const moradia = [
      transacao({ categoria: 'Moradia', valorCentavos: 9000, data: '2026-03-10' }),
      transacao({ categoria: 'Mercado', valorCentavos: 250, data: '2026-03-10' }),
      transacao({ categoria: 'Lazer', valorCentavos: 250, data: '2026-03-10' }),
      transacao({ categoria: 'Transporte', valorCentavos: 250, data: '2026-03-10' }),
      transacao({ categoria: 'Saúde', valorCentavos: 250, data: '2026-03-10' }),
    ];
    expect(chaves(moradia)).not.toContain('concentracao:Moradia');
  });

  it('menos de 5 despesas no mês: não dispara', () => {
    const lista = [
      transacao({ categoria: 'Lazer', valorCentavos: 9000, data: '2026-03-10' }),
      transacao({ categoria: 'Mercado', valorCentavos: 1000, data: '2026-03-10' }),
    ];
    expect(chaves(lista)).not.toContain('concentracao:Lazer');
  });
});

describe('regra 4 — 5+ despesas de até R$ 20 em 7 dias', () => {
  it('5 pequenas disparam com a soma; 4 não; fora da janela não conta', () => {
    const cinco = Array.from({ length: 5 }, () =>
      transacao({ valorCentavos: 1500, data: '2026-03-15' }),
    );
    const dicas = gerarDicas(cinco, [], REFERENCIA);
    const dica = dicas.find((d) => d.regra === 4);
    expect(dica?.texto).toContain('75,00');

    expect(chaves(cinco.slice(0, 4))).not.toContain('compras-pequenas');

    const foraDaJanela = [
      ...cinco.slice(0, 4),
      transacao({ valorCentavos: 1500, data: '2026-03-11' }), // 7 dias antes: fora
    ];
    expect(chaves(foraDaJanela)).not.toContain('compras-pequenas');
  });

  it('despesa de R$ 20,01 não entra na conta', () => {
    const lista = [
      ...Array.from({ length: 4 }, () =>
        transacao({ valorCentavos: 2000, data: '2026-03-16' }),
      ),
      transacao({ valorCentavos: 2001, data: '2026-03-16' }),
    ];
    expect(chaves(lista)).not.toContain('compras-pequenas');
  });
});

describe('regra 5 — despesas do mês maiores que as receitas', () => {
  it('dispara só quando há receita registrada e despesa maior', () => {
    const lista = [
      transacao({ tipo: 'receita', categoria: 'Salário', valorCentavos: 100000, data: '2026-03-05' }),
      transacao({ valorCentavos: 120000, data: '2026-03-10' }),
    ];
    expect(chaves(lista)).toContain('saldo-negativo-mes');

    const semReceita = [transacao({ valorCentavos: 120000, data: '2026-03-10' })];
    expect(chaves(semReceita)).not.toContain('saldo-negativo-mes');
  });
});

describe('escolher a dica do dia', () => {
  const candidatas = gerarDicas(
    [
      transacao({ tipo: 'receita', categoria: 'Salário', valorCentavos: 1000, data: '2026-03-05' }),
      transacao({ categoria: 'Mercado', valorCentavos: 5000, data: '2026-03-10' }),
    ],
    [],
    REFERENCIA,
  );

  it('sem dados suficientes, nenhuma dica é inventada', () => {
    expect(gerarDicas([], [], REFERENCIA)).toEqual([]);
    expect(escolherDicaDoDia([], null, REFERENCIA)).toBeNull();
  });

  it('no máximo uma por dia', () => {
    const primeira = candidatas[0]!;
    expect(
      escolherDicaDoDia(candidatas, { chave: primeira.chave, data: REFERENCIA, semanaInicio: '2026-03-16' }, REFERENCIA),
    ).toBeNull();
  });

  it('não repete a mesma dica na mesma semana, mas outra dica pode entrar', () => {
    // Semana de 16/03/2026 (segunda) a 22/03/2026 (domingo).
    const usada = candidatas[0]!;
    const escolhida = escolherDicaDoDia(
      candidatas,
      { chave: usada.chave, data: '2026-03-17', semanaInicio: '2026-03-16' },
      REFERENCIA,
    );
    expect(escolhida?.chave).not.toBe(usada.chave);
  });

  it('a mesma dica pode voltar na semana seguinte', () => {
    const usada = candidatas[0]!;
    const escolhida = escolherDicaDoDia(
      candidatas,
      { chave: usada.chave, data: '2026-03-17', semanaInicio: '2026-03-16' },
      '2026-03-24',
    );
    expect(escolhida?.chave).toBe(usada.chave);
  });
});
