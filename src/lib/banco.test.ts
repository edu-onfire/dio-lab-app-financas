import 'fake-indexeddb/auto';

import { beforeEach, describe, expect, it } from 'vitest';

import { SobraDB } from './banco';
import { classificarCategoria } from './categorias';
import {
  adicionarTransacao,
  atualizarTransacao,
  buscarMetaPorNome,
  criarMeta,
  definirConfiguracao,
  excluirTransacao,
  listarTransacoes,
  mapaAprendidas,
  obterConfiguracao,
} from './repositorio';

let banco: SobraDB;

beforeEach(async () => {
  banco = new SobraDB(`financas-chat-teste-${Date.now()}-${Math.random()}`);
  await banco.open();
});

describe('repositório de transações', () => {
  it('adiciona e lista da mais recente para a mais antiga', async () => {
    await adicionarTransacao(banco, {
      tipo: 'despesa', valorCentavos: 1000, categoria: 'Transporte',
      descricao: 'uber', data: '2026-03-17',
    });
    await adicionarTransacao(banco, {
      tipo: 'receita', valorCentavos: 250000, categoria: 'Salário',
      descricao: 'salário', data: '2026-03-18',
    });

    const lista = await listarTransacoes(banco);
    expect(lista.map((t) => t.descricao)).toEqual(['salário', 'uber']);
    expect(lista[1]?.valorCentavos).toBe(1000);
  });

  it('filtra por tipo, categoria, período e busca', async () => {
    await adicionarTransacao(banco, {
      tipo: 'despesa', valorCentavos: 5000, categoria: 'Mercado',
      descricao: 'mercado', data: '2026-03-10',
    });
    await adicionarTransacao(banco, {
      tipo: 'despesa', valorCentavos: 3000, categoria: 'Transporte',
      descricao: 'uber', data: '2026-02-10',
    });

    expect(await listarTransacoes(banco, { tipo: 'receita' })).toHaveLength(0);
    expect(await listarTransacoes(banco, { categoria: 'Mercado' })).toHaveLength(1);
    expect(
      await listarTransacoes(banco, { de: '2026-03-01', ate: '2026-03-31' }),
    ).toHaveLength(1);
    expect(await listarTransacoes(banco, { busca: 'UBER' })).toHaveLength(1);
  });

  it('excluir remove a transação', async () => {
    const t = await adicionarTransacao(banco, {
      tipo: 'despesa', valorCentavos: 1000, categoria: 'Outros',
      descricao: 'algo', data: '2026-03-18',
    });
    await excluirTransacao(banco, t.id);
    expect(await listarTransacoes(banco)).toHaveLength(0);
  });

  it('corrigir a categoria memoriza a palavra para os próximos registros', async () => {
    const t = await adicionarTransacao(banco, {
      tipo: 'despesa', valorCentavos: 4500, categoria: 'Outros',
      descricao: 'farmacinha', data: '2026-03-18',
    });

    await atualizarTransacao(banco, t.id, { categoria: 'Saúde' });

    const mapa = await mapaAprendidas(banco);
    expect(mapa['farmacinha']).toBe('Saúde');
    const proxima = classificarCategoria('farmacinha 30', 'despesa', mapa);
    expect(proxima).toEqual({ categoria: 'Saúde', origem: 'aprendida' });
  });

  it('não aprende quando a categoria não muda', async () => {
    const t = await adicionarTransacao(banco, {
      tipo: 'despesa', valorCentavos: 4500, categoria: 'Saúde',
      descricao: 'farmacia', data: '2026-03-18',
    });
    await atualizarTransacao(banco, t.id, { valorCentavos: 4600 });
    expect(await mapaAprendidas(banco)).toEqual({});
  });
});

describe('metas e configurações', () => {
  it('busca meta pelo nome ignorando acento e caixa', async () => {
    await criarMeta(banco, {
      tipo: 'juntar', nome: 'Viagem', categoria: null,
      valorAlvoCentavos: 100000, prazo: null,
    });
    expect((await buscarMetaPorNome(banco, 'viagem'))?.nome).toBe('Viagem');
    expect(await buscarMetaPorNome(banco, 'carro')).toBeUndefined();
  });

  it('guarda e lê configuração', async () => {
    await definirConfiguracao(banco, 'boas-vindas-vista', 'sim');
    expect(await obterConfiguracao(banco, 'boas-vindas-vista')).toBe('sim');
  });
});
