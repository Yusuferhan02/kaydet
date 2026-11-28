import type { CategoryId, PlatformId } from './bookmark';

export type ReviewFilter = 'all' | 'unreviewed' | 'reviewed';
export type CompletionFilter = 'all' | 'open' | 'completed';
export type ArchiveFilter = 'active' | 'archived' | 'all';
export type BookmarkSort = 'newest' | 'oldest' | 'recently_updated' | 'title';

export interface BookmarkFilter {
  search?: string;
  // boş dizi = filtre yok
  categories?: CategoryId[];
  platforms?: PlatformId[];
  tags?: string[];
  review?: ReviewFilter;
  completion?: CompletionFilter;
  archive?: ArchiveFilter;
}

export interface BookmarkQuery extends BookmarkFilter {
  sort?: BookmarkSort;
  pinnedFirst?: boolean;
  limit?: number;
  offset?: number;
}

export interface BookmarkStats {
  total: number;
  active: number;
  unreviewed: number;
  completed: number;
  archived: number;
  pendingSync: number;
  byCategory: Record<CategoryId, number>;
  byPlatform: Record<PlatformId, number>;
}

export interface TagWithCount {
  name: string;
  count: number;
}
