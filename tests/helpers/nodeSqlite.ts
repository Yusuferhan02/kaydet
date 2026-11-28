import { DatabaseSync } from 'node:sqlite';

import { Database, type SqlConnection, type SqlValue } from '../../src/db/connection';
import { migrateDatabase } from '../../src/db/migrate';
import { createRepositories } from '../../src/db/repositories';

export function createNodeConnection(path = ':memory:'): SqlConnection & { raw: DatabaseSync } {
  const raw = new DatabaseSync(path);
  return {
    raw,
    async execAsync(source) {
      raw.exec(source);
    },
    async runAsync(source, params: SqlValue[]) {
      const result = raw.prepare(source).run(...params);
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      };
    },
    async getAllAsync<T>(source: string, params: SqlValue[]) {
      return raw.prepare(source).all(...params) as T[];
    },
    async getFirstAsync<T>(source: string, params: SqlValue[]) {
      return (raw.prepare(source).get(...params) as T | undefined) ?? null;
    },
  };
}

export async function createTestRepositories() {
  const connection = createNodeConnection();
  const database = new Database(connection);
  await migrateDatabase(database);

  let clock = 1_000;
  let sequence = 0;
  const repositories = createRepositories({
    database,
    now: () => (clock += 1),
    createId: () => `id-${String((sequence += 1)).padStart(4, '0')}`,
  });
  return { connection, database, ...repositories };
}
