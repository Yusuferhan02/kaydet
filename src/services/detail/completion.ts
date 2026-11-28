import type { CategoryId, PlatformId } from '../../types/bookmark';

export interface CompletionLabels {
  done: string;
  open: string;
}

const VIDEO_PLATFORMS: ReadonlySet<PlatformId> = new Set(['youtube', 'tiktok', 'vimeo', 'instagram']);

export function completionLabels(category: CategoryId, platform: PlatformId): CompletionLabels {
  switch (category) {
    case 'recipe':
      return { done: 'Denendi', open: 'Denenecek' };
    case 'place':
      return { done: 'Gidildi', open: 'Gidilecek' };
    case 'product':
      return { done: 'Satın alındı', open: 'Alınacak' };
    case 'watch_read':
      return VIDEO_PLATFORMS.has(platform)
        ? { done: 'İzlendi', open: 'İzlenecek' }
        : { done: 'Okundu', open: 'Okunacak' };
    case 'education':
      return { done: 'Öğrenildi', open: 'Öğrenilecek' };
    case 'other':
      return { done: 'Tamamlandı', open: 'Bekliyor' };
  }
}
