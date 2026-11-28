import type { Database } from './connection';
import { SchemaTooNewError } from './errors';
import { MIGRATIONS, type Migration } from './schema';

async function readUserVersion(database: Database): Promise<number> {
  return database.read(async (sql) => {
    const row = await sql.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
    return row?.user_version ?? 0;
  });
}

export async function migrateDatabase(
  database: Database,
  migrations: readonly Migration[] = MIGRATIONS,
): Promise<void> {
  // bu PRAGMA'lar transaction içinde çalışmıyor
  await database.exec('PRAGMA journal_mode = WAL;');
  await database.exec('PRAGMA foreign_keys = ON;');

  const current = await readUserVersion(database);
  const latest = migrations.reduce((max, migration) => Math.max(max, migration.version), 0);
  if (current > latest) {
    throw new SchemaTooNewError(current, latest);
  }

  const pending = migrations
    .filter((migration) => migration.version > current)
    .sort((a, b) => a.version - b.version);

  for (const migration of pending) {
    await database.write(async (sql) => {
      await sql.execAsync(migration.sql);
      await sql.execAsync(`PRAGMA user_version = ${Math.trunc(migration.version)}`);
    });
  }
}
