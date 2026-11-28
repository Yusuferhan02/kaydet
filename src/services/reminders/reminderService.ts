import type { ReminderRepository } from '../../db/repositories/reminderRepository';
import type { Reminder } from '../../types/reminder';

export interface ScheduleRequest {
  title: string;
  body: string;
  date: number;
  bookmarkId: string;
}

export interface NotificationPort {
  ensurePermission(): Promise<boolean>;
  schedule(request: ScheduleRequest): Promise<string>;
  cancel(notificationId: string): Promise<void>;
}

export type ScheduleOutcome =
  | { kind: 'scheduled'; reminder: Reminder }
  | { kind: 'denied' }
  | { kind: 'past' };

export interface ReminderServiceDependencies {
  reminders: ReminderRepository;
  port: NotificationPort;
  now?: () => number;
}

export function createReminderService({ reminders, port, now = Date.now }: ReminderServiceDependencies) {
  async function clear(bookmarkId: string): Promise<void> {
    for (const reminder of await reminders.listByBookmark(bookmarkId)) {
      await port.cancel(reminder.notificationId).catch(() => undefined);
      await reminders.remove(reminder.id);
    }
  }

  return {
    clear,

    async set(
      bookmark: { id: string; title: string },
      message: string,
      scheduledAt: number,
    ): Promise<ScheduleOutcome> {
      if (scheduledAt <= now()) {
        return { kind: 'past' };
      }
      if (!(await port.ensurePermission())) {
        return { kind: 'denied' };
      }
      await clear(bookmark.id);
      const notificationId = await port.schedule({
        title: bookmark.title,
        body: message,
        date: scheduledAt,
        bookmarkId: bookmark.id,
      });
      try {
        const reminder = await reminders.create({
          bookmarkId: bookmark.id,
          notificationId,
          message,
          scheduledAt,
        });
        return { kind: 'scheduled', reminder };
      } catch (error) {
        // db'ye yazılamazsa bildirimi de iptal et
        await port.cancel(notificationId).catch(() => undefined);
        throw error;
      }
    },

    async upcoming(bookmarkId: string): Promise<Reminder | null> {
      const list = await reminders.listByBookmark(bookmarkId);
      return list.find((reminder) => reminder.scheduledAt > now()) ?? null;
    },
  };
}

export type ReminderService = ReturnType<typeof createReminderService>;
