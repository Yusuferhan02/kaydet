import type { BookmarkListItem, Currency } from '../../types/bookmark';

const CURRENCY_SYMBOLS: Readonly<Record<Currency, string>> = {
  TRY: '₺',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

export function formatPrice(amount: number, currency: Currency): string {
  const [integer = '0', decimals = '00'] = amount.toFixed(2).split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${CURRENCY_SYMBOLS[currency]}${grouped}${decimals === '00' ? '' : `,${decimals}`}`;
}

const VIDEO_PLATFORMS = new Set(['youtube', 'tiktok', 'vimeo', 'instagram']);

export function actionSummary(item: BookmarkListItem): string {
  const isDone = item.completedAt !== null;

  switch (item.category) {
    case 'recipe': {
      if (isDone) {
        return 'Denendi';
      }
      if (item.ingredientCount === 0) {
        return 'Tarif';
      }
      return item.checkedIngredientCount > 0
        ? `${item.checkedIngredientCount}/${item.ingredientCount} malzeme`
        : `${item.ingredientCount} malzeme`;
    }
    case 'place': {
      const place = item.details.place;
      const label = place?.district ?? place?.city ?? place?.name ?? null;
      if (isDone) {
        return label ? `Gidildi · ${label}` : 'Gidildi';
      }
      return label ? `${label} · Harita` : 'Konum eklenmedi';
    }
    case 'product': {
      if (isDone) {
        return 'Satın alındı';
      }
      const product = item.details.product;
      return product && product.estimatedPrice !== null
        ? `${formatPrice(product.estimatedPrice, product.currency)} · İstek listesi`
        : 'İstek listesi';
    }
    case 'watch_read': {
      if (VIDEO_PLATFORMS.has(item.platform)) {
        return isDone ? 'İzlendi' : 'İzlenmedi';
      }
      return isDone ? 'Okundu' : 'Okunmadı';
    }
    case 'education':
      return isDone ? 'Öğrenildi' : 'Öğrenilecek';
    case 'other': {
      if (isDone) {
        return 'Tamamlandı';
      }
      return item.viewedAt === null ? 'İncelenmedi' : 'İncelendi';
    }
  }
}
