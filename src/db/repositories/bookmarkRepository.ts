import {
  CATEGORY_IDS,
  PLATFORM_IDS,
  type BookmarkDetails,
  type BookmarkListItem,
  type BookmarkWithRelations,
  type CategoryId,
  type MetadataPatch,
  type NewBookmarkInput,
  type PlaceDetails,
  type PlatformId,
  type ProductDetails,
  type UpdateBookmarkInput,
} from '../../types/bookmark';
import type { BookmarkFilter, BookmarkQuery, BookmarkStats } from '../../types/query';
import { cleanText, nullableText } from '../../utils/text';
import { fallbackTitle, parseLink } from '../../utils/url';
import type { SqlConnection, SqlValue } from '../connection';
import { BookmarkNotFoundError } from '../errors';
import { buildOrderBy, buildPage, buildWhere } from '../filters';
import { toBookmark, type BookmarkRow } from '../mappers';
import { refreshSearchText } from '../searchIndex';
import type { RepositoryContext } from './context';
import { insertIngredients, selectIngredients } from './ingredientRows';
import { deleteOrphanTags, replaceBookmarkTags, selectTagsByBookmark } from './tagRows';

export const MAX_METADATA_ATTEMPTS = 5;

interface ListRow extends BookmarkRow {
  ingredient_count: number;
  checked_ingredient_count: number;
}

export interface CreateBookmarkResult {
  bookmark: BookmarkWithRelations;
  created: boolean;
}

export interface DeleteBookmarkResult {
  deleted: boolean;
  notificationIds: string[];
}

const SELECT_LIST = `
  SELECT b.*,
    (SELECT COUNT(*) FROM ingredients i WHERE i.bookmark_id = b.id) AS ingredient_count,
    (SELECT COUNT(*) FROM ingredients i WHERE i.bookmark_id = b.id AND i.is_checked = 1)
      AS checked_ingredient_count
  FROM bookmarks b`;

async function hydrate(sql: SqlConnection, rows: ListRow[]): Promise<BookmarkListItem[]> {
  const tags = await selectTagsByBookmark(
    sql,
    rows.map((row) => row.id),
  );
  return rows.map((row) => ({
    ...toBookmark(row),
    tags: tags.get(row.id) ?? [],
    ingredientCount: row.ingredient_count,
    checkedIngredientCount: row.checked_ingredient_count,
  }));
}

async function findById(sql: SqlConnection, id: string): Promise<BookmarkWithRelations | null> {
  const row = await sql.getFirstAsync<ListRow>(`${SELECT_LIST} WHERE b.id = ?`, [id]);
  if (!row) {
    return null;
  }
  const [item] = await hydrate(sql, [row]);
  if (!item) {
    return null;
  }
  return { ...item, ingredients: await selectIngredients(sql, id) };
}

async function requireById(sql: SqlConnection, id: string): Promise<BookmarkWithRelations> {
  const bookmark = await findById(sql, id);
  if (!bookmark) {
    throw new BookmarkNotFoundError(id);
  }
  return bookmark;
}

// sadece boş alanları doldur
function fillMissing<T extends object>(current: T | undefined, incoming: T | undefined): T | undefined {
  if (!current || !incoming) {
    return current ?? incoming;
  }
  const merged = { ...current };
  for (const key of Object.keys(incoming) as Array<keyof T>) {
    if (merged[key] === null) {
      merged[key] = incoming[key];
    }
  }
  return merged;
}

function mergeDetails(current: BookmarkDetails, incoming: BookmarkDetails = {}): BookmarkDetails {
  const place = fillMissing<PlaceDetails>(current.place, incoming.place);
  const product = fillMissing<ProductDetails>(current.product, incoming.product);
  return { ...(place ? { place } : {}), ...(product ? { product } : {}) };
}

function zeroCounts<K extends string>(keys: readonly K[]): Record<K, number> {
  return Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
}

export function createBookmarkRepository(context: RepositoryContext) {
  const { database, now } = context;

  // sütun adları sadece bu dosyadan gelir
  async function updateColumns(
    sql: SqlConnection,
    id: string,
    columns: Record<string, SqlValue>,
  ): Promise<void> {
    const names = Object.keys(columns);
    const result = await sql.runAsync(
      `UPDATE bookmarks SET ${names.map((name) => `${name} = ?`).join(', ')} WHERE id = ?`,
      [...names.map((name) => columns[name] ?? null), id],
    );
    if (result.changes === 0) {
      throw new BookmarkNotFoundError(id);
    }
  }

  function mutate(id: string, columns: () => Record<string, SqlValue>) {
    return database.write(async (sql) => {
      await updateColumns(sql, id, columns());
      return requireById(sql, id);
    });
  }

  return {
    create(input: NewBookmarkInput): Promise<CreateBookmarkResult> {
      return database.write(async (sql) => {
        const link = parseLink(input.url);
        const existing = await sql.getFirstAsync<{ id: string }>(
          'SELECT id FROM bookmarks WHERE normalized_url = ?',
          [link.normalizedUrl],
        );
        if (existing) {
          return { bookmark: await requireById(sql, existing.id), created: false };
        }

        const id = context.createId();
        const timestamp = now();
        const title = cleanText(input.title);
        await sql.runAsync(
          `INSERT INTO bookmarks
             (id, url, normalized_url, platform, category, category_source, title,
              is_title_custom, description, shared_text, notes, image_url, author, site_name,
              details_json, metadata_status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            link.url,
            link.normalizedUrl,
            input.platform ?? link.platform,
            input.category ?? 'other',
            input.categorySource ?? 'auto',
            title || fallbackTitle(link),
            title && input.isTitleCustom ? 1 : 0,
            cleanText(input.description),
            nullableText(input.sharedText),
            cleanText(input.notes),
            nullableText(input.imageUrl),
            nullableText(input.author),
            nullableText(input.siteName),
            JSON.stringify(input.details ?? {}),
            input.metadataStatus ?? 'pending_sync',
            timestamp,
            timestamp,
          ],
        );
        await insertIngredients(sql, context, id, input.ingredients ?? []);
        await replaceBookmarkTags(sql, context, id, input.tags ?? []);
        await refreshSearchText(sql, id);
        return { bookmark: await requireById(sql, id), created: true };
      });
    },

    getById(id: string): Promise<BookmarkWithRelations | null> {
      return database.read((sql) => findById(sql, id));
    },

    findByUrl(url: string): Promise<BookmarkWithRelations | null> {
      return database.read(async (sql) => {
        const row = await sql.getFirstAsync<{ id: string }>(
          'SELECT id FROM bookmarks WHERE normalized_url = ?',
          [parseLink(url).normalizedUrl],
        );
        return row ? findById(sql, row.id) : null;
      });
    },

    list(query: BookmarkQuery = {}): Promise<BookmarkListItem[]> {
      return database.read(async (sql) => {
        const where = buildWhere(query);
        const page = buildPage(query.limit, query.offset);
        const rows = await sql.getAllAsync<ListRow>(
          `${SELECT_LIST} ${where.sql} ${buildOrderBy(query.sort, query.pinnedFirst)} ${page.sql}`,
          [...where.params, ...page.params],
        );
        return hydrate(sql, rows);
      });
    },

    count(filter: BookmarkFilter = {}): Promise<number> {
      return database.read(async (sql) => {
        const where = buildWhere(filter);
        const row = await sql.getFirstAsync<{ total: number }>(
          `SELECT COUNT(*) AS total FROM bookmarks b ${where.sql}`,
          where.params,
        );
        return row?.total ?? 0;
      });
    },

    update(id: string, input: UpdateBookmarkInput): Promise<BookmarkWithRelations> {
      return database.write(async (sql) => {
        const current = await requireById(sql, id);
        const columns: Record<string, SqlValue> = { updated_at: now() };

        const title = cleanText(input.title);
        if (title && title !== current.title) {
          columns.title = title;
          columns.is_title_custom = 1;
        }
        if (input.description !== undefined) {
          columns.description = cleanText(input.description);
        }
        if (input.notes !== undefined) {
          columns.notes = cleanText(input.notes);
        }
        if (input.sharedText !== undefined) {
          columns.shared_text = nullableText(input.sharedText);
        }
        if (input.imageUrl !== undefined) {
          columns.image_url = nullableText(input.imageUrl);
        }
        if (input.category !== undefined) {
          columns.category = input.category;
          columns.category_source = 'manual';
        }
        if (input.details !== undefined) {
          columns.details_json = JSON.stringify({ ...current.details, ...input.details });
        }

        await updateColumns(sql, id, columns);
        if (input.tags !== undefined) {
          await replaceBookmarkTags(sql, context, id, input.tags);
        }
        await refreshSearchText(sql, id);
        return requireById(sql, id);
      });
    },

    setPinned(id: string, isPinned: boolean): Promise<BookmarkWithRelations> {
      return mutate(id, () => ({ is_pinned: isPinned ? 1 : 0, updated_at: now() }));
    },

    setArchived(id: string, isArchived: boolean): Promise<BookmarkWithRelations> {
      return mutate(id, () => ({ is_archived: isArchived ? 1 : 0, updated_at: now() }));
    },

    setCompleted(id: string, isCompleted: boolean): Promise<BookmarkWithRelations> {
      return database.write(async (sql) => {
        const current = await requireById(sql, id);
        const timestamp = now();
        await updateColumns(sql, id, {
          completed_at: isCompleted ? (current.completedAt ?? timestamp) : null,
          viewed_at: isCompleted ? (current.viewedAt ?? timestamp) : current.viewedAt,
          updated_at: timestamp,
        });
        return requireById(sql, id);
      });
    },

    // updatedAt'e dokunmaz
    markViewed(id: string): Promise<void> {
      return database.write(async (sql) => {
        await sql.runAsync('UPDATE bookmarks SET viewed_at = ? WHERE id = ? AND viewed_at IS NULL', [
          now(),
          id,
        ]);
      });
    },

    markUnviewed(id: string): Promise<BookmarkWithRelations> {
      return mutate(id, () => ({ viewed_at: null, updated_at: now() }));
    },

    delete(id: string): Promise<DeleteBookmarkResult> {
      return database.write(async (sql) => {
        const reminders = await sql.getAllAsync<{ notification_id: string }>(
          'SELECT notification_id FROM reminders WHERE bookmark_id = ?',
          [id],
        );
        const result = await sql.runAsync('DELETE FROM bookmarks WHERE id = ?', [id]);
        await deleteOrphanTags(sql);
        return {
          deleted: result.changes > 0,
          notificationIds: reminders.map((reminder) => reminder.notification_id),
        };
      });
    },

    applyMetadata(id: string, patch: MetadataPatch): Promise<BookmarkWithRelations> {
      return database.write(async (sql) => {
        const current = await requireById(sql, id);
        const timestamp = now();
        const title = cleanText(patch.title);
        const imageUrl = nullableText(patch.imageUrl);
        const keepCategory = current.categorySource === 'manual' || patch.category === undefined;

        await updateColumns(sql, id, {
          title: !current.isTitleCustom && title ? title : current.title,
          description: current.description || cleanText(patch.description),
          // kapak linkleri zamanla ölüyor, yenisi gelirse onu al
          image_url: imageUrl ?? current.imageUrl,
          author: current.author ?? nullableText(patch.author),
          site_name: current.siteName ?? nullableText(patch.siteName),
          category: keepCategory ? current.category : (patch.category ?? current.category),
          details_json: JSON.stringify(mergeDetails(current.details, patch.details)),
          metadata_status: patch.status,
          metadata_attempts: current.metadataAttempts + 1,
          metadata_last_attempt_at: timestamp,
          metadata_error: nullableText(patch.error),
          metadata_fetched_at: timestamp,
          updated_at: timestamp,
        });
        // kullanıcının listesi varsa üstüne yazma
        if (current.ingredients.length === 0) {
          await insertIngredients(sql, context, id, patch.ingredients ?? []);
        }
        await refreshSearchText(sql, id);
        return requireById(sql, id);
      });
    },

    listPendingSync(limit = 20): Promise<BookmarkListItem[]> {
      return database.read(async (sql) => {
        const rows = await sql.getAllAsync<ListRow>(
          `${SELECT_LIST}
            WHERE b.metadata_status = 'pending_sync' AND b.metadata_attempts < ?
            ORDER BY b.created_at ASC
            LIMIT ?`,
          [MAX_METADATA_ATTEMPTS, limit],
        );
        return hydrate(sql, rows);
      });
    },

    recordSyncFailure(id: string, error: string): Promise<void> {
      return database.write(async (sql) => {
        await sql.runAsync(
          `UPDATE bookmarks
              SET metadata_attempts = metadata_attempts + 1,
                  metadata_last_attempt_at = ?,
                  metadata_error = ?
            WHERE id = ?`,
          [now(), error.slice(0, 500), id],
        );
      });
    },

    requeueMetadata(id: string): Promise<BookmarkWithRelations> {
      return mutate(id, () => ({
        metadata_status: 'pending_sync',
        metadata_attempts: 0,
        metadata_error: null,
        updated_at: now(),
      }));
    },

    getStats(): Promise<BookmarkStats> {
      return database.read(async (sql) => {
        const totals = await sql.getFirstAsync<Record<string, number | null>>(
          `SELECT
             COUNT(*) AS total,
             SUM(is_archived = 0) AS active,
             SUM(is_archived = 0 AND viewed_at IS NULL AND completed_at IS NULL) AS unreviewed,
             SUM(completed_at IS NOT NULL) AS completed,
             SUM(is_archived = 1) AS archived,
             SUM(metadata_status = 'pending_sync') AS pending_sync
           FROM bookmarks`,
          [],
        );
        const groups = await sql.getAllAsync<{ category: string; platform: string; total: number }>(
          `SELECT category, platform, COUNT(*) AS total
             FROM bookmarks WHERE is_archived = 0
            GROUP BY category, platform`,
          [],
        );

        const byCategory = zeroCounts<CategoryId>(CATEGORY_IDS);
        const byPlatform = zeroCounts<PlatformId>(PLATFORM_IDS);
        for (const group of groups) {
          const category = CATEGORY_IDS.find((value) => value === group.category) ?? 'other';
          const platform = PLATFORM_IDS.find((value) => value === group.platform) ?? 'web';
          byCategory[category] += group.total;
          byPlatform[platform] += group.total;
        }

        return {
          total: totals?.total ?? 0,
          active: totals?.active ?? 0,
          unreviewed: totals?.unreviewed ?? 0,
          completed: totals?.completed ?? 0,
          archived: totals?.archived ?? 0,
          pendingSync: totals?.pending_sync ?? 0,
          byCategory,
          byPlatform,
        };
      });
    },
  };
}

export type BookmarkRepository = ReturnType<typeof createBookmarkRepository>;
