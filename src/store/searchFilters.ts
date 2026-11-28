import type { CategoryId, PlatformId } from '../types/bookmark';
import type { BookmarkFilter } from '../types/query';

export const SEARCH_STATUSES = [
  { id: 'all', label: 'Hepsi' },
  { id: 'unreviewed', label: 'İncelenmemiş' },
  { id: 'open', label: 'Bekleyen' },
  { id: 'completed', label: 'Tamamlanan' },
  { id: 'archived', label: 'Arşiv' },
] as const;
export type SearchStatus = (typeof SEARCH_STATUSES)[number]['id'];

export interface SearchFilters {
  text: string;
  platforms: PlatformId[];
  categories: CategoryId[];
  status: SearchStatus;
}

export const EMPTY_FILTERS: Readonly<SearchFilters> = {
  text: '',
  platforms: [],
  categories: [],
  status: 'all',
};

export function toggleValue<T>(values: readonly T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

export function hasActiveFilters(filters: SearchFilters): boolean {
  return (
    filters.text.trim().length > 0 ||
    filters.platforms.length > 0 ||
    filters.categories.length > 0 ||
    filters.status !== 'all'
  );
}

function statusQuery(filters: SearchFilters): BookmarkFilter {
  switch (filters.status) {
    case 'all':
      return { archive: filters.text.trim() ? 'all' : 'active' };
    case 'unreviewed':
      return { archive: 'active', review: 'unreviewed' };
    case 'open':
      return { archive: 'active', completion: 'open' };
    case 'completed':
      return { archive: 'all', completion: 'completed' };
    case 'archived':
      return { archive: 'archived' };
  }
}

export function searchQuery(filters: SearchFilters): BookmarkFilter {
  return {
    search: filters.text.trim(),
    platforms: filters.platforms,
    categories: filters.categories,
    ...statusQuery(filters),
  };
}
