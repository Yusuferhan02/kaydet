import { foldText } from '../utils/text';
import type { SqlConnection } from './connection';
import { BookmarkNotFoundError } from './errors';
import { parseDetails, type BookmarkRow } from './mappers';

// Başlık, not, etiket ya da malzeme değişince aynı transaction'da çağır.
export async function refreshSearchText(sql: SqlConnection, bookmarkId: string): Promise<void> {
  const row = await sql.getFirstAsync<BookmarkRow>('SELECT * FROM bookmarks WHERE id = ?', [
    bookmarkId,
  ]);
  if (!row) {
    throw new BookmarkNotFoundError(bookmarkId);
  }

  const related = await sql.getAllAsync<{ value: string }>(
    `SELECT text AS value FROM ingredients WHERE bookmark_id = ?
     UNION ALL
     SELECT t.name AS value FROM tags t
       JOIN bookmark_tags bt ON bt.tag_id = t.id
      WHERE bt.bookmark_id = ?`,
    [bookmarkId, bookmarkId],
  );
  const place = parseDetails(row.details_json).place;

  const document = [
    row.title,
    row.description,
    row.shared_text,
    row.notes,
    row.author,
    row.site_name,
    row.url,
    place?.name,
    place?.district,
    place?.city,
    place?.address,
    ...related.map((item) => item.value),
  ]
    .filter((part): part is string => Boolean(part))
    .join(' ');

  await sql.runAsync('UPDATE bookmarks SET search_text = ? WHERE id = ?', [
    foldText(document),
    bookmarkId,
  ]);
}

export async function touchBookmark(
  sql: SqlConnection,
  bookmarkId: string,
  timestamp: number,
): Promise<void> {
  await sql.runAsync('UPDATE bookmarks SET updated_at = ? WHERE id = ?', [timestamp, bookmarkId]);
  await refreshSearchText(sql, bookmarkId);
}
