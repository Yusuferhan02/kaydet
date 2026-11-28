import type { BackupBookmark, BackupReminder } from '../../services/backup/backupFormat';
import { fallbackTitle, parseLink } from '../../utils/url';
import { toBookmark, toReminder, type BookmarkRow, type ReminderRow } from '../mappers';
import { refreshSearchText } from '../searchIndex';
import type { RepositoryContext } from './context';
import { insertIngredients, selectIngredients } from './ingredientRows';
import { replaceBookmarkTags, selectTagsByBookmark } from './tagRows';

export interface RestoredBookmark {
  id: string;
  title: string;
  reminders: BackupReminder[];
}

export interface RestoreResult {
  added: RestoredBookmark[];
  skipped: number;
}

export function createBackupRepository(context: RepositoryContext) {
  const { database } = context;

  return {
    exportAll(): Promise<BackupBookmark[]> {
      return database.read(async (sql) => {
        const rows = await sql.getAllAsync<BookmarkRow>(
          'SELECT * FROM bookmarks ORDER BY created_at ASC, id ASC',
          [],
        );
        const tags = await selectTagsByBookmark(sql, rows.map((row) => row.id));
        const records: BackupBookmark[] = [];
        for (const row of rows) {
          const {
            id, normalizedUrl: _normalized, platform: _platform, metadataAttempts: _attempts,
            metadataLastAttemptAt: _lastAttempt, metadataError: _error, metadataFetchedAt: _fetched,
            ...bookmark
          } = toBookmark(row);
          const ingredients = await selectIngredients(sql, id);
          const reminders = await sql.getAllAsync<ReminderRow>(
            'SELECT * FROM reminders WHERE bookmark_id = ? ORDER BY scheduled_at ASC',
            [id],
          );
          records.push({
            ...bookmark,
            tags: tags.get(id) ?? [],
            ingredients: ingredients.map(({ text, name, quantity, unit, isChecked, source }) => ({
              text, name, quantity, unit, isChecked, source,
            })),
            reminders: reminders
              .map(toReminder)
              .map(({ message, scheduledAt }) => ({ message, scheduledAt })),
          });
        }
        return records;
      });
    },

    importAll(records: readonly BackupBookmark[]): Promise<RestoreResult> {
      return database.write(async (sql) => {
        const result: RestoreResult = { added: [], skipped: 0 };
        for (const record of records) {
          const link = parseLink(record.url);
          const existing = await sql.getFirstAsync<{ id: string }>(
            'SELECT id FROM bookmarks WHERE normalized_url = ?',
            [link.normalizedUrl],
          );
          if (existing) {
            result.skipped += 1;
            continue;
          }
          const id = context.createId();
          const title = record.title || fallbackTitle(link);
          await sql.runAsync(
            `INSERT INTO bookmarks
               (id, url, normalized_url, platform, category, category_source, title,
                is_title_custom, description, shared_text, notes, image_url, author, site_name,
                details_json, metadata_status, is_pinned, is_archived, viewed_at, completed_at,
                created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id, link.url, link.normalizedUrl, link.platform, record.category,
              record.categorySource, title, record.isTitleCustom ? 1 : 0, record.description,
              record.sharedText, record.notes, record.imageUrl, record.author, record.siteName,
              JSON.stringify(record.details), record.metadataStatus, record.isPinned ? 1 : 0,
              record.isArchived ? 1 : 0, record.viewedAt, record.completedAt, record.createdAt,
              record.updatedAt,
            ],
          );
          await insertIngredients(sql, context, id, record.ingredients);
          await replaceBookmarkTags(sql, context, id, record.tags);
          await refreshSearchText(sql, id);
          result.added.push({ id, title, reminders: record.reminders });
        }
        return result;
      });
    },
  };
}

export type BackupRepository = ReturnType<typeof createBackupRepository>;
