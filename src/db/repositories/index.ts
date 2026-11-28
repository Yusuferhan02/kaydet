import { createBackupRepository, type BackupRepository } from './backupRepository';
import { createBookmarkRepository, type BookmarkRepository } from './bookmarkRepository';
import type { RepositoryContext } from './context';
import { createIngredientRepository, type IngredientRepository } from './ingredientRepository';
import { createReminderRepository, type ReminderRepository } from './reminderRepository';
import { createSettingsRepository, type SettingsRepository } from './settingsRepository';
import { createTagRepository, type TagRepository } from './tagRepository';

export interface Repositories {
  backup: BackupRepository;
  bookmarks: BookmarkRepository;
  ingredients: IngredientRepository;
  tags: TagRepository;
  reminders: ReminderRepository;
  settings: SettingsRepository;
}

export function createRepositories(context: RepositoryContext): Repositories {
  return {
    backup: createBackupRepository(context),
    bookmarks: createBookmarkRepository(context),
    ingredients: createIngredientRepository(context),
    tags: createTagRepository(context),
    reminders: createReminderRepository(context),
    settings: createSettingsRepository(context),
  };
}

export type { RepositoryContext } from './context';
export {
  MAX_METADATA_ATTEMPTS,
  type BookmarkRepository,
  type CreateBookmarkResult,
  type DeleteBookmarkResult,
} from './bookmarkRepository';
export type { IngredientRepository } from './ingredientRepository';
export type { ReminderRepository } from './reminderRepository';
export type { SettingsRepository } from './settingsRepository';
export type { TagRepository } from './tagRepository';
