import type { Ingredient, NewIngredientInput } from '../../types/bookmark';
import { cleanText, nullableText } from '../../utils/text';
import type { SqlConnection } from '../connection';
import { toIngredient, type IngredientRow } from '../mappers';
import type { RepositoryContext } from './context';

export async function selectIngredients(
  sql: SqlConnection,
  bookmarkId: string,
): Promise<Ingredient[]> {
  const rows = await sql.getAllAsync<IngredientRow>(
    'SELECT * FROM ingredients WHERE bookmark_id = ? ORDER BY position ASC, created_at ASC',
    [bookmarkId],
  );
  return rows.map(toIngredient);
}

export async function insertIngredients(
  sql: SqlConnection,
  context: RepositoryContext,
  bookmarkId: string,
  inputs: readonly NewIngredientInput[],
): Promise<string[]> {
  const last = await sql.getFirstAsync<{ position: number | null }>(
    'SELECT MAX(position) AS position FROM ingredients WHERE bookmark_id = ?',
    [bookmarkId],
  );
  let position = (last?.position ?? -1) + 1;
  const createdIds: string[] = [];

  for (const input of inputs) {
    const text = cleanText(input.text);
    if (!text) {
      continue;
    }
    const id = context.createId();
    await sql.runAsync(
      `INSERT INTO ingredients
         (id, bookmark_id, text, name, quantity, unit, is_checked, source, position, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        bookmarkId,
        text,
        nullableText(input.name) ?? text,
        input.quantity ?? null,
        nullableText(input.unit),
        input.isChecked ? 1 : 0,
        input.source ?? 'manual',
        position,
        context.now(),
      ],
    );
    createdIds.push(id);
    position += 1;
  }
  return createdIds;
}
