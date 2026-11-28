import { cleanText, foldText } from '../../utils/text';
import type { SqlConnection } from '../connection';
import type { RepositoryContext } from './context';

const MAX_TAG_LENGTH = 40;

export function prepareTagNames(names: readonly string[]): Array<{ name: string; key: string }> {
  const unique = new Map<string, string>();
  for (const raw of names) {
    const name = cleanText(raw).replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, MAX_TAG_LENGTH);
    const key = foldText(name);
    if (key && !unique.has(key)) {
      unique.set(key, name.trim());
    }
  }
  return [...unique].map(([key, name]) => ({ key, name }));
}

export async function deleteOrphanTags(sql: SqlConnection): Promise<void> {
  await sql.runAsync(
    'DELETE FROM tags WHERE NOT EXISTS (SELECT 1 FROM bookmark_tags bt WHERE bt.tag_id = tags.id)',
    [],
  );
}

export async function replaceBookmarkTags(
  sql: SqlConnection,
  context: RepositoryContext,
  bookmarkId: string,
  names: readonly string[],
): Promise<void> {
  await sql.runAsync('DELETE FROM bookmark_tags WHERE bookmark_id = ?', [bookmarkId]);

  for (const { key, name } of prepareTagNames(names)) {
    await sql.runAsync(
      `INSERT INTO tags (id, name, name_normalized) VALUES (?, ?, ?)
       ON CONFLICT (name_normalized) DO NOTHING`,
      [context.createId(), name, key],
    );
    await sql.runAsync(
      `INSERT INTO bookmark_tags (bookmark_id, tag_id)
       SELECT ?, id FROM tags WHERE name_normalized = ?`,
      [bookmarkId, key],
    );
  }
  await deleteOrphanTags(sql);
}

export async function selectTagsByBookmark(
  sql: SqlConnection,
  bookmarkIds: readonly string[],
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>();
  if (bookmarkIds.length === 0) {
    return result;
  }
  const rows = await sql.getAllAsync<{ bookmark_id: string; name: string }>(
    `SELECT bt.bookmark_id, t.name
       FROM bookmark_tags bt JOIN tags t ON t.id = bt.tag_id
      WHERE bt.bookmark_id IN (SELECT value FROM json_each(?))
      ORDER BY t.name_normalized ASC`,
    [JSON.stringify(bookmarkIds)],
  );
  for (const row of rows) {
    const names = result.get(row.bookmark_id);
    if (names) {
      names.push(row.name);
    } else {
      result.set(row.bookmark_id, [row.name]);
    }
  }
  return result;
}
