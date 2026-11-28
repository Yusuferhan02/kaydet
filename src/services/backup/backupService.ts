import type { Repositories } from '../../db/repositories';
import type { ReminderService } from '../reminders/reminderService';
import {
  BACKUP_APP,
  BACKUP_FORMAT_VERSION,
  parseBackup,
  type BackupDocument,
  type BackupSettings,
} from './backupFormat';

export interface CreatedBackup {
  fileName: string;
  json: string;
  count: number;
}

export interface RestoreSummary {
  added: number;
  skipped: number;
  invalid: number;
  reminders: number;
}

const twoDigits = (value: number) => String(value).padStart(2, '0');

// API anahtarı yedeğe girmez
export async function createBackup(
  { backup, settings }: Pick<Repositories, 'backup' | 'settings'>,
  now: Date,
): Promise<CreatedBackup> {
  const { themePreference, viewMode, clipboardDetectionEnabled } = await settings.getAll();
  const document: BackupDocument = {
    app: BACKUP_APP,
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: now.toISOString(),
    settings: { themePreference, viewMode, clipboardDetectionEnabled },
    bookmarks: await backup.exportAll(),
  };
  const day = `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
  return {
    fileName: `kaydet-yedek-${day}.json`,
    json: JSON.stringify(document, null, 2),
    count: document.bookmarks.length,
  };
}

export async function restoreBackup(
  { backup, settings }: Pick<Repositories, 'backup' | 'settings'>,
  reminderService: ReminderService,
  source: string,
): Promise<RestoreSummary> {
  const parsed = parseBackup(source);
  const { added, skipped } = await backup.importAll(parsed.bookmarks);

  for (const key of Object.keys(parsed.settings) as Array<keyof BackupSettings>) {
    const value = parsed.settings[key];
    if (value !== undefined) {
      await settings.set(key, value);
    }
  }

  let reminders = 0;
  for (const item of added) {
    for (const reminder of item.reminders) {
      try {
        const outcome = await reminderService.set(item, reminder.message, reminder.scheduledAt);
        reminders += outcome.kind === 'scheduled' ? 1 : 0;
      } catch {
        // bildirim kurulamasa da kayıtlar yüklendi
      }
    }
  }
  return { added: added.length, skipped, invalid: parsed.invalid, reminders };
}
