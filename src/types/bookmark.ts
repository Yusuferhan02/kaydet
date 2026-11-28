export const PLATFORM_IDS = [
  'instagram',
  'tiktok',
  'youtube',
  'x',
  'reddit',
  'vimeo',
  'web',
] as const;
export type PlatformId = (typeof PLATFORM_IDS)[number];

export const CATEGORY_IDS = [
  'recipe',
  'place',
  'product',
  'watch_read',
  'education',
  'other',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

// manual ise otomatik sınıflandırma dokunmaz
export const CATEGORY_SOURCES = ['auto', 'manual'] as const;
export type CategorySource = (typeof CATEGORY_SOURCES)[number];

// pending_sync = çevrimdışı kuyruk
export const METADATA_STATUSES = ['pending_sync', 'fetched', 'fallback'] as const;
export type MetadataStatus = (typeof METADATA_STATUSES)[number];

export const PRODUCT_PRIORITIES = ['low', 'medium', 'high'] as const;
export type ProductPriority = (typeof PRODUCT_PRIORITIES)[number];

export const CURRENCIES = ['TRY', 'USD', 'EUR', 'GBP'] as const;
export type Currency = (typeof CURRENCIES)[number];

export interface PlaceDetails {
  name: string | null;
  city: string | null;
  district: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface ProductDetails {
  estimatedPrice: number | null;
  currency: Currency;
  priority: ProductPriority;
}

// Gidildi, izlendi, alındı, denendi hepsi completedAt üzerinden.
export interface BookmarkDetails {
  place?: PlaceDetails;
  product?: ProductDetails;
}

export interface Ingredient {
  id: string;
  bookmarkId: string;
  text: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  isChecked: boolean;
  source: 'auto' | 'manual';
  position: number;
  createdAt: number;
}

export interface NewIngredientInput {
  text: string;
  name?: string;
  quantity?: number | null;
  unit?: string | null;
  isChecked?: boolean;
  source?: Ingredient['source'];
}

export type IngredientPatch = Partial<
  Pick<Ingredient, 'text' | 'name' | 'quantity' | 'unit' | 'isChecked'>
>;

export interface Bookmark {
  id: string;
  url: string;
  // sadece tekrar kayıt kontrolü için
  normalizedUrl: string;
  platform: PlatformId;
  category: CategoryId;
  categorySource: CategorySource;
  title: string;
  isTitleCustom: boolean;
  description: string;
  sharedText: string | null;
  notes: string;
  imageUrl: string | null;
  author: string | null;
  siteName: string | null;
  details: BookmarkDetails;
  metadataStatus: MetadataStatus;
  metadataAttempts: number;
  metadataLastAttemptAt: number | null;
  metadataError: string | null;
  metadataFetchedAt: number | null;
  isPinned: boolean;
  isArchived: boolean;
  // null ise incelenmemiş
  viewedAt: number | null;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface BookmarkListItem extends Bookmark {
  tags: string[];
  ingredientCount: number;
  checkedIngredientCount: number;
}

export interface BookmarkWithRelations extends BookmarkListItem {
  ingredients: Ingredient[];
}

export interface NewBookmarkInput {
  url: string;
  title?: string;
  isTitleCustom?: boolean;
  description?: string;
  sharedText?: string | null;
  notes?: string;
  platform?: PlatformId;
  category?: CategoryId;
  categorySource?: CategorySource;
  imageUrl?: string | null;
  author?: string | null;
  siteName?: string | null;
  details?: BookmarkDetails;
  metadataStatus?: MetadataStatus;
  tags?: string[];
  ingredients?: NewIngredientInput[];
}

export interface UpdateBookmarkInput {
  title?: string;
  description?: string;
  notes?: string;
  sharedText?: string | null;
  imageUrl?: string | null;
  category?: CategoryId;
  details?: BookmarkDetails;
  tags?: string[];
}

export interface MetadataPatch {
  status: Exclude<MetadataStatus, 'pending_sync'>;
  title?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  author?: string | null;
  siteName?: string | null;
  category?: CategoryId;
  details?: BookmarkDetails;
  ingredients?: NewIngredientInput[];
  error?: string | null;
}
