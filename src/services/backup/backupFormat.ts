import { isRecord, oneOf, parseDetails } from '../../db/mappers';
import {
  CATEGORY_IDS,
  CATEGORY_SOURCES,
  METADATA_STATUSES,
  type Bookmark,
  type NewIngredientInput,
} from '../../types/bookmark';
import { THEME_PREFERENCES, VIEW_MODES, type AppSettings } from '../../types/settings';
import { cleanText, nullableText } from '../../utils/text';
import { parseLink } from '../../utils/url';

export const BACKUP_APP = 'kaydet';
export const BACKUP_FORMAT_VERSION = 1;
export const MAX_BACKUP_CHARACTERS = 10_000_000;

const MAX_TEXT = 20_000;
const MAX_LIST = 500;

export type BackupSettings = Partial<
  Pick<AppSettings, 'themePreference' | 'viewMode' | 'clipboardDetectionEnabled'>
>;

export interface BackupReminder {
  message: string;
  scheduledAt: number;
}

export type BackupBookmark = Pick<
  Bookmark,
  | 'url' | 'title' | 'isTitleCustom' | 'description' | 'sharedText' | 'notes' | 'category'
  | 'categorySource' | 'imageUrl' | 'author' | 'siteName' | 'details' | 'metadataStatus'
  | 'isPinned' | 'isArchived' | 'viewedAt' | 'completedAt' | 'createdAt' | 'updatedAt'
> & {
  tags: string[];
  ingredients: NewIngredientInput[];
  reminders: BackupReminder[];
};

export interface BackupDocument {
  app: typeof BACKUP_APP;
  formatVersion: number;
  exportedAt: string;
  settings: BackupSettings;
  bookmarks: BackupBookmark[];
}

export interface ParsedBackup {
  settings: BackupSettings;
  bookmarks: BackupBookmark[];
  invalid: number;
}

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

function text(value: unknown): string {
  return typeof value === 'string' ? cleanText(value).slice(0, MAX_TEXT) : '';
}

function optionalText(value: unknown): string | null {
  return nullableText(text(value));
}

function timestamp(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.trunc(value) : null;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value.slice(0, MAX_LIST) : [];
}

function webUrl(value: unknown): string | null {
  return typeof value === 'string' && /^https?:\/\//i.test(value) ? value : null;
}

function parseIngredient(value: unknown): NewIngredientInput | null {
  if (!isRecord(value) || !text(value.text)) {
    return null;
  }
  return {
    text: text(value.text),
    name: text(value.name) || text(value.text),
    quantity: typeof value.quantity === 'number' && Number.isFinite(value.quantity) ? value.quantity : null,
    unit: optionalText(value.unit),
    isChecked: value.isChecked === true,
    source: value.source === 'auto' ? 'auto' : 'manual',
  };
}

function parseReminder(value: unknown): BackupReminder | null {
  if (!isRecord(value)) {
    return null;
  }
  const scheduledAt = timestamp(value.scheduledAt);
  const message = text(value.message);
  return scheduledAt && message ? { message, scheduledAt } : null;
}

function isPresent<T>(value: T | null): value is T {
  return value !== null;
}

function parseBookmark(value: unknown, now: number): BackupBookmark | null {
  if (!isRecord(value) || typeof value.url !== 'string' || !/^https?:\/\//i.test(value.url)) {
    return null;
  }
  try {
    parseLink(value.url);
  } catch {
    return null;
  }
  const createdAt = timestamp(value.createdAt) ?? now;
  return {
    url: value.url,
    title: text(value.title),
    isTitleCustom: value.isTitleCustom === true,
    description: text(value.description),
    sharedText: optionalText(value.sharedText),
    notes: text(value.notes),
    category: oneOf(CATEGORY_IDS, value.category, 'other'),
    categorySource: oneOf(CATEGORY_SOURCES, value.categorySource, 'auto'),
    imageUrl: webUrl(value.imageUrl),
    author: optionalText(value.author),
    siteName: optionalText(value.siteName),
    details: parseDetails(JSON.stringify(value.details ?? {})),
    metadataStatus: oneOf(METADATA_STATUSES, value.metadataStatus, 'pending_sync'),
    isPinned: value.isPinned === true,
    isArchived: value.isArchived === true,
    viewedAt: timestamp(value.viewedAt),
    completedAt: timestamp(value.completedAt),
    createdAt,
    updatedAt: timestamp(value.updatedAt) ?? createdAt,
    tags: list(value.tags).map(text).filter(Boolean),
    ingredients: list(value.ingredients).map(parseIngredient).filter(isPresent),
    reminders: list(value.reminders).map(parseReminder).filter(isPresent),
  };
}

function parseSettings(value: unknown): BackupSettings {
  if (!isRecord(value)) {
    return {};
  }
  const settings: BackupSettings = {};
  const theme = THEME_PREFERENCES.find((option) => option === value.themePreference);
  const viewMode = VIEW_MODES.find((option) => option === value.viewMode);
  if (theme) {
    settings.themePreference = theme;
  }
  if (viewMode) {
    settings.viewMode = viewMode;
  }
  if (typeof value.clipboardDetectionEnabled === 'boolean') {
    settings.clipboardDetectionEnabled = value.clipboardDetectionEnabled;
  }
  return settings;
}

export function parseBackup(source: string, now = Date.now()): ParsedBackup {
  if (source.length > MAX_BACKUP_CHARACTERS) {
    throw new BackupError('Dosya çok büyük (en fazla 10 MB).');
  }
  let document: unknown;
  try {
    document = JSON.parse(source);
  } catch {
    throw new BackupError('Dosya geçerli bir JSON değil.');
  }
  if (!isRecord(document) || document.app !== BACKUP_APP || !Array.isArray(document.bookmarks)) {
    throw new BackupError('Bu dosya bir Kaydet yedeği değil.');
  }
  if (typeof document.formatVersion !== 'number' || document.formatVersion > BACKUP_FORMAT_VERSION) {
    throw new BackupError('Yedek, uygulamanın daha yeni bir sürümüyle alınmış.');
  }
  const bookmarks = document.bookmarks.map((entry) => parseBookmark(entry, now)).filter(isPresent);
  return {
    settings: parseSettings(document.settings),
    bookmarks,
    invalid: document.bookmarks.length - bookmarks.length,
  };
}
