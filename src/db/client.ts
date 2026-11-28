import { randomUUID } from 'expo-crypto';
import { openDatabaseAsync } from 'expo-sqlite';

import { Database } from './connection';
import { migrateDatabase } from './migrate';
import { createRepositories, type Repositories } from './repositories';

const DATABASE_NAME = 'kaydet.db';

let instance: Promise<Repositories> | null = null;

async function initialize(): Promise<Repositories> {
  const connection = await openDatabaseAsync(DATABASE_NAME);
  try {
    const database = new Database(connection);
    await migrateDatabase(database);
    return createRepositories({ database, now: Date.now, createId: randomUUID });
  } catch (error) {
    await connection.closeAsync().catch(() => undefined);
    throw error;
  }
}

export function getRepositories(): Promise<Repositories> {
  instance ??= initialize().catch((error: unknown) => {
    instance = null;
    throw error;
  });
  return instance;
}
