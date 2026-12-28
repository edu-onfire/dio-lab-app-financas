import 'fake-indexeddb/auto';

import { beforeEach, describe, expect, it } from 'vitest';

import {
  criarBackup,
  gerarCsv,
  neutralizarCelula,
  serializarBackup,
  validarBackup,
} from './backup';
import { SobraDB } from './banco';
import {
  adicionarTransacao,
  apagarAssociacao,
  apagarTodosDados,
  importarBackup,
  listarAprendidas,
  listarMetas,
  listarTransacoes,
  mapaAprendidas,
} from './repositorio';
import type { Meta, Transacao } from './tipos';

const META: Meta = {
  id: 'meta-1',
  tipo: 'juntar',
  nome: 'viagem',
  categoria: null,
  valorAlvoCentavos: 100000,
  prazo: null,
  criadaEm: '2026-03-01T10:00:00.000Z',
};

const TRANSACAO: Transacao = {
  id: 'tx-1',
  tipo: 'aporte',
  valorCentavos: 10000,
  categoria: 'Aporte',
  descricao: 'viagem',
  data: '2026-03-10',
  metaId: 'meta-1',
  criadaEm: '2026-03-10T10:00:00.000Z',
  atualizadaEm: '2026-03-10T10:00:00.000Z',
};

function backupValido() {
  return criarBackup([TRANSACAO], [META], [{ palavra: 'pizza', categoria: 'Alimentação' }], '2026-03-18T10:00:00.000Z');
}

describe('validarBackup', () => {
  it('aceita um backup bom e faz round-trip pelo JSON', () => {
    const texto = serializarBackup(backupValido());
    const resultado = validarBackup(JSON.parse(texto) as unknown);
    expect(resultado.ok).toBe(true);
    expect(resultado.backup?.transacoes).toHaveLength(1);
  });

  it('rejeita formato e versão errados', () => {
    const errado = { ...backupValido(), formato: 'outro-app', versao: 99 };
    const resultado = validarBackup(errado);
    expect(resultado.ok).toBe(false);
    expect(resultado.backup).toBeUndefined();
  });

  it('rejeita valor não inteiro, data inexistente e id duplicado', () => {
    const valorRuim = backupValido();
    valorRuim.transacoes = [{ ...TRANSACAO, valorCentavos: 10.5 }];
    expect(validarBackup(valorRuim).ok).toBe(false);

    const dataRuim = backupValido();
    dataRuim.transacoes = [{ ...TRANSACAO, data: '2026-02-30' }];
    expect(validarBackup(dataRuim).ok).toBe(false);

    const duplicado = backupValido();
    duplicado.transacoes = [TRANSACAO, { ...TRANSACAO }];
    expect(validarBackup(duplicado).ok).toBe(false);
  });

  it('rejeita aporte apontando para meta que não está no backup', () => {
    const orfao = backupValido();
    orfao.metas = [];
    expect(validarBackup(orfao).ok).toBe(false);
  });

  it('rejeita lixo que não é objeto', () => {
    expect(validarBackup('texto').ok).toBe(false);
    expect(validarBackup(null).ok).toBe(false);
    expect(validarBackup([1, 2]).ok).toBe(false);
  });
});

describe('CSV', () => {
  it('neutraliza células que virariam fórmula na planilha', () => {
    expect(neutralizarCelula('=2+2')).toBe("'=2+2");
    expect(neutralizarCelula('@soma')).toBe("'@soma");
    expect(neutralizarCelula('texto normal')).toBe('texto normal');
  });

  it('gera cabeçalho e linhas com descrição perigosa neutralizada', () => {
    const csv = gerarCsv([{ ...TRANSACAO, descricao: '=SUM(A1)', tipo: 'despesa', categoria: 'Outros' }]);
    expect(csv).toContain('Data;Descrição;Categoria;Tipo;Valor (R$)');
    expect(csv).toContain("'=SUM(A1)");
    expect(csv).toContain('100,00');
  });
});

describe('importar e apagar', () => {
  let banco: SobraDB;
  beforeEach(async () => {
    banco = new SobraDB(`financas-chat-backup-${Date.now()}-${Math.random()}`);
    await banco.open();
  });

  it('substituir: exportado, apagado e reimportado sem perdas', async () => {
    await adicionarTransacao(banco, {
      tipo: 'despesa', valorCentavos: 5000, categoria: 'Mercado',
      descricao: 'mercado', data: '2026-03-10',
    });
    await banco.metas.add(META);
    await banco.aprendidas.put({ palavra: 'pizza', categoria: 'Alimentação' });

    const backup = criarBackup(
      await listarTransacoes(banco),
      await listarMetas(banco),
      await listarAprendidas(banco),
      '2026-03-18T10:00:00.000Z',
    );

    await apagarTodosDados(banco);
    expect(await listarTransacoes(banco)).toHaveLength(0);

    const resultado = await importarBackup(banco, backup, 'substituir');
    expect(resultado.transacoes).toBe(1);

    const restauradas = await listarTransacoes(banco);
    expect(restauradas).toHaveLength(1);
    expect(restauradas[0]?.descricao).toBe('mercado');
    expect(await listarMetas(banco)).toHaveLength(1);
    expect((await mapaAprendidas(banco))['pizza']).toBe('Alimentação');
  });

  it('juntar: IDs repetidos ganham código novo e aportes religam à meta', async () => {
    await banco.metas.add(META);
    await banco.transacoes.add(TRANSACAO);

    const resultado = await importarBackup(banco, backupValido(), 'juntar');
    expect(resultado).toEqual({ transacoes: 1, metas: 1, aprendidas: 1 });

    const transacoes = await listarTransacoes(banco);
    expect(transacoes).toHaveLength(2);
    const ids = new Set(transacoes.map((t) => t.id));
    expect(ids.size).toBe(2);

    const metas = await listarMetas(banco);
    expect(metas).toHaveLength(2);
    const idsMeta = new Set(metas.map((m) => m.id));
    for (const t of transacoes) {
      expect(t.metaId).not.toBeNull();
      expect(idsMeta.has(t.metaId!)).toBe(true);
    }
  });

  it('apagar associação remove só ela; apagar tudo limpa o banco inteiro', async () => {
    await banco.aprendidas.put({ palavra: 'pizza', categoria: 'Alimentação' });
    await banco.aprendidas.put({ palavra: 'uber', categoria: 'Transporte' });
    await apagarAssociacao(banco, 'pizza');
    expect(await mapaAprendidas(banco)).toEqual({ uber: 'Transporte' });

    await adicionarTransacao(banco, {
      tipo: 'despesa', valorCentavos: 1000, categoria: 'Outros',
      descricao: 'algo', data: '2026-03-18',
    });
    await apagarTodosDados(banco);
    expect(await listarTransacoes(banco)).toHaveLength(0);
    expect(await mapaAprendidas(banco)).toEqual({});
  });
});
