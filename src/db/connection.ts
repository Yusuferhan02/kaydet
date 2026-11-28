export type SqlValue = string | number | null;

export interface SqlRunResult {
  changes: number;
  lastInsertRowId: number;
}

export interface SqlConnection {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlValue[]): Promise<SqlRunResult>;
  getAllAsync<T>(source: string, params: SqlValue[]): Promise<T[]>;
  getFirstAsync<T>(source: string, params: SqlValue[]): Promise<T | null>;
}

// Sorgular sırayla çalışsın, yoksa okuma yarım transaction'ı görebiliyor.
// read/write içinden tekrar read/write çağırma, kilitlenir.
export class Database {
  private tail: Promise<unknown> = Promise.resolve();

  constructor(private readonly connection: SqlConnection) {}

  read<T>(task: (sql: SqlConnection) => Promise<T>): Promise<T> {
    return this.enqueue(() => task(this.connection));
  }

  write<T>(task: (sql: SqlConnection) => Promise<T>): Promise<T> {
    return this.enqueue(async () => {
      await this.connection.execAsync('BEGIN IMMEDIATE');
      try {
        const result = await task(this.connection);
        await this.connection.execAsync('COMMIT');
        return result;
      } catch (error) {
        // rollback patlarsa da asıl hata görünsün
        await this.connection.execAsync('ROLLBACK').catch(() => undefined);
        throw error;
      }
    });
  }

  exec(source: string): Promise<void> {
    return this.enqueue(() => this.connection.execAsync(source));
  }

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const result = this.tail.then(job);
    this.tail = result.catch(() => undefined);
    return result;
  }
}
