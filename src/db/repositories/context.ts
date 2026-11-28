import type { Database } from '../connection';

export interface RepositoryContext {
  database: Database;
  now: () => number;
  createId: () => string;
}
