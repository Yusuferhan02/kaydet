import type { Ingredient, IngredientPatch, NewIngredientInput } from '../../types/bookmark';
import { cleanText, nullableText } from '../../utils/text';
import type { SqlConnection } from '../connection';
import { BookmarkNotFoundError, IngredientNotFoundError } from '../errors';
import { toIngredient, type IngredientRow } from '../mappers';
import { touchBookmark } from '../searchIndex';
import type { RepositoryContext } from './context';
import { insertIngredients, selectIngredients } from './ingredientRows';

async function requireIngredient(sql: SqlConnection, id: string): Promise<Ingredient> {
  const row = await sql.getFirstAsync<IngredientRow>('SELECT * FROM ingredients WHERE id = ?', [id]);
  if (!row) {
    throw new IngredientNotFoundError(id);
  }
  return toIngredient(row);
}

export function createIngredientRepository(context: RepositoryContext) {
  const { database, now } = context;

  return {
    listByBookmark(bookmarkId: string): Promise<Ingredient[]> {
      return database.read((sql) => selectIngredients(sql, bookmarkId));
    },

    add(bookmarkId: string, inputs: NewIngredientInput[]): Promise<Ingredient[]> {
      return database.write(async (sql) => {
        const bookmark = await sql.getFirstAsync<{ id: string }>(
          'SELECT id FROM bookmarks WHERE id = ?',
          [bookmarkId],
        );
        if (!bookmark) {
          throw new BookmarkNotFoundError(bookmarkId);
        }
        await insertIngredients(sql, context, bookmarkId, inputs);
        await touchBookmark(sql, bookmarkId, now());
        return selectIngredients(sql, bookmarkId);
      });
    },

    update(id: string, patch: IngredientPatch): Promise<Ingredient> {
      return database.write(async (sql) => {
        const current = await requireIngredient(sql, id);
        const next: Ingredient = {
          ...current,
          text: cleanText(patch.text) || current.text,
          name: cleanText(patch.name) || current.name,
          quantity: patch.quantity === undefined ? current.quantity : patch.quantity,
          unit: patch.unit === undefined ? current.unit : nullableText(patch.unit),
          isChecked: patch.isChecked ?? current.isChecked,
        };
        await sql.runAsync(
          `UPDATE ingredients
              SET text = ?, name = ?, quantity = ?, unit = ?, is_checked = ?
            WHERE id = ?`,
          [next.text, next.name, next.quantity, next.unit, next.isChecked ? 1 : 0, id],
        );
        await touchBookmark(sql, current.bookmarkId, now());
        return next;
      });
    },

    // sık çağrılıyor, arama indeksini yenilemiyoruz
    setChecked(id: string, isChecked: boolean): Promise<void> {
      return database.write(async (sql) => {
        const result = await sql.runAsync('UPDATE ingredients SET is_checked = ? WHERE id = ?', [
          isChecked ? 1 : 0,
          id,
        ]);
        if (result.changes === 0) {
          throw new IngredientNotFoundError(id);
        }
      });
    },

    uncheckAll(bookmarkId: string): Promise<void> {
      return database.write(async (sql) => {
        await sql.runAsync('UPDATE ingredients SET is_checked = 0 WHERE bookmark_id = ?', [
          bookmarkId,
        ]);
      });
    },

    remove(id: string): Promise<void> {
      return database.write(async (sql) => {
        const current = await requireIngredient(sql, id);
        await sql.runAsync('DELETE FROM ingredients WHERE id = ?', [id]);
        await touchBookmark(sql, current.bookmarkId, now());
      });
    },
  };
}

export type IngredientRepository = ReturnType<typeof createIngredientRepository>;
