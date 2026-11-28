import type { CategoryId } from '../types/bookmark';
import type { BookmarkFilter, BookmarkStats } from '../types/query';

export type ChipId = 'all' | 'unreviewed' | CategoryId;

export interface Chip {
  id: ChipId;
  label: string;
  isPermanent: boolean;
}

export const CHIPS: readonly Chip[] = [
  { id: 'all', label: 'Tümü', isPermanent: true },
  { id: 'unreviewed', label: 'İncelenmemişler', isPermanent: true },
  { id: 'recipe', label: 'Tarifler', isPermanent: true },
  { id: 'place', label: 'Mekânlar', isPermanent: true },
  { id: 'product', label: 'Ürünler', isPermanent: true },
  { id: 'watch_read', label: 'İzle & Oku', isPermanent: true },
  { id: 'education', label: 'Eğitim', isPermanent: false },
  { id: 'other', label: 'Diğer', isPermanent: false },
];

export function visibleChips(byCategory: Record<CategoryId, number>, selected: ChipId): Chip[] {
  return CHIPS.filter(
    (chip) =>
      chip.isPermanent ||
      chip.id === selected ||
      (chip.id !== 'all' && chip.id !== 'unreviewed' && byCategory[chip.id] > 0),
  );
}

export function chipQuery(id: ChipId): BookmarkFilter {
  if (id === 'all') {
    return {};
  }
  return id === 'unreviewed' ? { review: 'unreviewed' } : { categories: [id] };
}

export function chipCount(id: ChipId, stats: BookmarkStats): number {
  if (id === 'all') {
    return stats.active;
  }
  return id === 'unreviewed' ? stats.unreviewed : stats.byCategory[id];
}
