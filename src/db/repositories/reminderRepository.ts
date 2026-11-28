import type { NewReminderInput, Reminder } from '../../types/reminder';
import { toReminder, type ReminderRow } from '../mappers';
import type { RepositoryContext } from './context';

export function createReminderRepository({ database, now, createId }: RepositoryContext) {
  return {
    create(input: NewReminderInput): Promise<Reminder> {
      return database.write(async (sql) => {
        const reminder: Reminder = { ...input, id: createId(), createdAt: now() };
        await sql.runAsync(
          `INSERT INTO reminders
             (id, bookmark_id, notification_id, message, scheduled_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            reminder.id,
            reminder.bookmarkId,
            reminder.notificationId,
            reminder.message,
            reminder.scheduledAt,
            reminder.createdAt,
          ],
        );
        return reminder;
      });
    },

    listByBookmark(bookmarkId: string): Promise<Reminder[]> {
      return database.read(async (sql) => {
        const rows = await sql.getAllAsync<ReminderRow>(
          'SELECT * FROM reminders WHERE bookmark_id = ? ORDER BY scheduled_at ASC',
          [bookmarkId],
        );
        return rows.map(toReminder);
      });
    },

    listUpcoming(): Promise<Reminder[]> {
      return database.read(async (sql) => {
        const rows = await sql.getAllAsync<ReminderRow>(
          'SELECT * FROM reminders WHERE scheduled_at > ? ORDER BY scheduled_at ASC',
          [now()],
        );
        return rows.map(toReminder);
      });
    },

    remove(id: string): Promise<void> {
      return database.write(async (sql) => {
        await sql.runAsync('DELETE FROM reminders WHERE id = ?', [id]);
      });
    },
  };
}

export type ReminderRepository = ReturnType<typeof createReminderRepository>;
