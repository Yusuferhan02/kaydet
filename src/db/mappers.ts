import {
  CATEGORY_IDS,
  CATEGORY_SOURCES,
  CURRENCIES,
  METADATA_STATUSES,
  PLATFORM_IDS,
  PRODUCT_PRIORITIES,
  type Bookmark,
  type BookmarkDetails,
  type Ingredient,
  type PlaceDetails,
  type ProductDetails,
} from '../types/bookmark';
import type { Reminder } from '../types/reminder';

export interface BookmarkRow {
  id: string;
  url: string;
  normalized_url: string;
  platform: string;
  category: string;
  category_source: string;
  title: string;
  is_title_custom: number;
  description: string;
  shared_text: string | null;
  notes: string;
  image_url: string | null;
  author: string | null;
  site_name: string | null;
  details_json: string;
  metadata_status: string;
  metadata_attempts: number;
  metadata_last_attempt_at: number | null;
  metadata_error: string | null;
  metadata_fetched_at: number | null;
  is_pinned: number;
  is_archived: number;
  viewed_at: number | null;
  completed_at: number | null;
  created_at: number;
  updated_at: number;
}

export interface IngredientRow {
  id: string;
  bookmark_id: string;
  text: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  is_checked: number;
  source: string;
  position: number;
  created_at: number;
}

export interface ReminderRow {
  id: string;
  bookmark_id: string;
  notification_id: string;
  message: string;
  scheduled_at: number;
  created_at: number;
}

export function oneOf<T extends string>(allowed: readonly T[], value: unknown, fallback: T): T {
  return allowed.find((candidate) => candidate === value) ?? fallback;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function optionalNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function parsePlace(value: unknown): PlaceDetails | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  return {
    name: optionalString(value.name),
    city: optionalString(value.city),
    district: optionalString(value.district),
    address: optionalString(value.address),
    latitude: optionalNumber(value.latitude),
    longitude: optionalNumber(value.longitude),
  };
}

function parseProduct(value: unknown): ProductDetails | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  return {
    estimatedPrice: optionalNumber(value.estimatedPrice),
    currency: oneOf(CURRENCIES, value.currency, 'TRY'),
    priority: oneOf(PRODUCT_PRIORITIES, value.priority, 'medium'),
  };
}

export function parseDetails(json: string): BookmarkDetails {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return {};
  }
  if (!isRecord(raw)) {
    return {};
  }
  const details: BookmarkDetails = {};
  const place = parsePlace(raw.place);
  const product = parseProduct(raw.product);
  if (place) {
    details.place = place;
  }
  if (product) {
    details.product = product;
  }
  return details;
}

export function toBookmark(row: BookmarkRow): Bookmark {
  return {
    id: row.id,
    url: row.url,
    normalizedUrl: row.normalized_url,
    platform: oneOf(PLATFORM_IDS, row.platform, 'web'),
    category: oneOf(CATEGORY_IDS, row.category, 'other'),
    categorySource: oneOf(CATEGORY_SOURCES, row.category_source, 'auto'),
    title: row.title,
    isTitleCustom: row.is_title_custom === 1,
    description: row.description,
    sharedText: row.shared_text,
    notes: row.notes,
    imageUrl: row.image_url,
    author: row.author,
    siteName: row.site_name,
    details: parseDetails(row.details_json),
    metadataStatus: oneOf(METADATA_STATUSES, row.metadata_status, 'fallback'),
    metadataAttempts: row.metadata_attempts,
    metadataLastAttemptAt: row.metadata_last_attempt_at,
    metadataError: row.metadata_error,
    metadataFetchedAt: row.metadata_fetched_at,
    isPinned: row.is_pinned === 1,
    isArchived: row.is_archived === 1,
    viewedAt: row.viewed_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toIngredient(row: IngredientRow): Ingredient {
  return {
    id: row.id,
    bookmarkId: row.bookmark_id,
    text: row.text,
    name: row.name,
    quantity: row.quantity,
    unit: row.unit,
    isChecked: row.is_checked === 1,
    source: row.source === 'auto' ? 'auto' : 'manual',
    position: row.position,
    createdAt: row.created_at,
  };
}

export function toReminder(row: ReminderRow): Reminder {
  return {
    id: row.id,
    bookmarkId: row.bookmark_id,
    notificationId: row.notification_id,
    message: row.message,
    scheduledAt: row.scheduled_at,
    createdAt: row.created_at,
  };
}
