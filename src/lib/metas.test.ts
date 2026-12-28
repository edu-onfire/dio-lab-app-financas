import 'fake-indexeddb/auto';

import { beforeEach, describe, expect, it } from 'vitest';

import { SobraDB } from './banco';
import { interpretarFrase } from './interpretar';
import {
  percentualParaBarra,
  progressoJuntar,
  progressoLimite,
  situacaoMetaTexto,
} from './metas';
import {
  adicionarTransacao,
  atualizarMeta,
  excluirMeta,
  listarTransacoes,
} from './repositorio';
import type { Meta, Transacao } from './tipos';

const REFERENCIA = '2026-03-18';

function transacao(parcial: Partial<Transacao>): Transacao {
  return {
    id: Math.random().toString(36).slice(2),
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
  id: 'm-limite',
  tipo: 'limite',
  nome: 'Mercado do mês',
  categoria: 'Mercado',
  valorAlvoCentavos: 60000,
  prazo: null,
  criadaEm: '2026-03-01T10:00:00',
};

const META_JUNTAR: Meta = {
  id: 'm-viagem',
  tipo: 'juntar',
  nome: 'viagem',
  categoria: null,
  valorAlvoCentavos: 100000,
  prazo: '2026-04-18',
  criadaEm: '2026-03-01T10:00:00',
};

describe('progresso de limite', () => {
  it('soma só a categoria no mês de referência', () => {
    const lista = [
      transacao({ valorCentavos: 30000, data: '2026-03-05' }),
      transacao({ valorCentavos: 18000, data: '2026-03-17' }),
      transacao({ valorCentavos: 9999, data: '2026-02-05' }),
      transacao({ valorCentavos: 5000, categoria: 'Lazer', data: '2026-03-05' }),
      transacao({ tipo: 'aporte', categoria: 'Aporte', valorCentavos: 7000, metaId: 'm-viagem', data: '2026-03-05' }),
    ];
    const p = progressoLimite(META_LIMITE, lista, REFERENCIA);
    expect(p.gastoCentavos).toBe(48000);
    expect(p.percentual).toBe(80);
    expect(p.nivel).toBe('atencao');
  });

  it('79,9% é ok; 100% é estourado', () => {
    const quase = [transacao({ valorCentavos: 47940, data: '2026-03-05' })];
    expect(progressoLimite(META_LIMITE, quase, REFERENCIA).nivel).toBe('ok');
    const cheio = [transacao({ valorCentavos: 60000, data: '2026-03-05' })];
    expect(progressoLimite(META_LIMITE, cheio, REFERENCIA).nivel).toBe('estourado');
  });
});

describe('progresso de juntar dinheiro', () => {
  it('soma aportes da meta e ignora despesas', () => {
    const lista = [
      transacao({ tipo: 'aporte', categoria: 'Aporte', valorCentavos: 25000, metaId: 'm-viagem' }),
      transacao({ tipo: 'aporte', categoria: 'Aporte', valorCentavos: 15000, metaId: 'm-viagem' }),
      transacao({ tipo: 'aporte', categoria: 'Aporte', valorCentavos: 9000, metaId: 'outra' }),
      transacao({ tipo: 'despesa', valorCentavos: 40000 }),
    ];
    const p = progressoJuntar(META_JUNTAR, lista, REFERENCIA);
    expect(p.juntadoCentavos).toBe(40000);
    expect(p.percentual).toBe(40);
    expect(p.faltaCentavos).toBe(60000);
    expect(p.diasParaPrazo).toBe(31);
  });

  it('barra limita a 0–100 mesmo se passar de 100%', () => {
    expect(percentualParaBarra(120)).toBe(100);
    expect(percentualParaBarra(-5)).toBe(0);
    expect(percentualParaBarra(40.4)).toBe(40);
  });

  it('texto da situação inclui números e prazo', () => {
    const texto = situacaoMetaTexto(META_JUNTAR, [], REFERENCIA);
    expect(texto).toContain('viagem');
    expect(texto).toContain('1.000,00');
    expect(texto).toContain('prazo em 31 dias');
  });
});

describe('pergunta sobre meta no chat', () => {
  it('como está a meta da viagem? → pergunta de meta', () => {
    const r = interpretarFrase('como está a meta da viagem?', REFERENCIA);
    expect(r).toMatchObject({ kind: 'pergunta', metrica: 'meta', metaNome: 'viagem' });
  });

  it('qual o progresso da minha meta carro? → pergunta de meta', () => {
    const r = interpretarFrase('qual o progresso da minha meta carro?', REFERENCIA);
    expect(r).toMatchObject({ kind: 'pergunta', metrica: 'meta', metaNome: 'carro' });
  });
});

describe('repositório de metas', () => {
  let banco: SobraDB;
  beforeEach(async () => {
    banco = new SobraDB(`financas-chat-metas-${Date.now()}-${Math.random()}`);
    await banco.open();
  });

  it('editar a meta altera o alvo; excluir desvincula os aportes', async () => {
    const meta = await banco.metas.add({
      id: 'm1', tipo: 'juntar', nome: 'viagem', categoria: null,
      valorAlvoCentavos: 100000, prazo: null, criadaEm: '2026-03-01T10:00:00',
    }).then(() => banco.metas.get('m1'));
    expect(meta).toBeDefined();

    await adicionarTransacao(banco, {
      tipo: 'aporte', valorCentavos: 10000, categoria: 'Aporte',
      descricao: 'viagem', data: '2026-03-10', metaId: 'm1',
    });

    const editada = await atualizarMeta(banco, 'm1', { valorAlvoCentavos: 80000 });
    expect(editada.valorAlvoCentavos).toBe(80000);

    await excluirMeta(banco, 'm1');
    const lista = await listarTransacoes(banco);
    expect(lista).toHaveLength(1);
    expect(lista[0]?.tipo).toBe('aporte');
    expect(lista[0]?.metaId).toBeNull();
  });
});
