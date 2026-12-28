import Dexie from 'dexie';
import type { Table } from 'dexie';

import type { AssociacaoAprendida, Configuracao, Meta, Transacao } from './tipos';

export class SobraDB extends Dexie {
  transacoes!: Table<Transacao, string>;
  metas!: Table<Meta, string>;
  aprendidas!: Table<AssociacaoAprendida, string>;
  configuracoes!: Table<Configuracao, string>;

  constructor(nome = 'financas-chat') {
    super(nome);
    this.version(1).stores({
      transacoes: 'id, data, categoria, tipo, metaId',
      metas: 'id, tipo, nome',
      aprendidas: 'palavra',
      configuracoes: 'chave',
    });
  }
}

/** Banco único do app, só no navegador do aparelho. */
export const db = new SobraDB();
