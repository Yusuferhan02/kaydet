import type { BookmarkRepository } from '../../db/repositories/bookmarkRepository';
import type { NewBookmarkInput } from '../../types/bookmark';
import { toIngredient } from '../classifier/ingredientExtractor';

const SAMPLES: ReadonlyArray<NewBookmarkInput & { isPinned?: boolean }> = [
  {
    url: 'https://www.nefisyemektarifleri.com/suzme-mercimek-corbasi-tarifi/',
    title: 'Süzme mercimek çorbası',
    category: 'recipe',
    imageUrl: 'https://i.nefisyemektarifleri.com/2015/02/18/suzme-mercimek-corbasi-tari.jpg',
    ingredients: [
      '1 su bardağı kırmızı mercimek',
      '1 adet soğan',
      '1 adet havuç',
      '1 adet patates',
      '2 yemek kaşığı tereyağı',
      '1 çay kaşığı kimyon',
    ]
      .map(toIngredient)
      .filter((item) => item !== null),
    isPinned: true,
  },
  {
    url: 'https://www.google.com/maps/search/?api=1&query=Galata+Kulesi',
    title: 'Galata Kulesi’nde gün batımı',
    category: 'place',
    details: {
      place: {
        name: 'Galata Kulesi',
        district: 'Beyoğlu',
        city: 'İstanbul',
        address: null,
        latitude: 41.0256,
        longitude: 28.9741,
      },
    },
  },
  {
    url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    title: 'Big Buck Bunny: açık kaynak kısa animasyon',
    category: 'watch_read',
    imageUrl: 'https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg',
  },
  {
    url: 'https://www.trendyol.com/sr?q=filtre%20kahve%20makinesi',
    title: 'Filtre kahve makinesi araştırması',
    category: 'product',
    details: { product: { estimatedPrice: 2499.9, currency: 'TRY', priority: 'medium' } },
  },
  {
    url: 'https://www.typescriptlang.org/docs/handbook/intro.html',
    title: 'TypeScript el kitabına baştan başla',
    category: 'education',
  },
  {
    url: 'https://tr.wikipedia.org/wiki/Galata_Kulesi',
    title: 'Galata Kulesi’nin tarihi',
    category: 'watch_read',
  },
];

export const SAMPLE_COUNT = SAMPLES.length;
export const SAMPLE_TAG = 'örnek';

export async function addSampleContent(bookmarks: BookmarkRepository): Promise<void> {
  // liste sırası korunsun diye tersten
  for (const { isPinned, ...sample } of [...SAMPLES].reverse()) {
    const { bookmark, created } = await bookmarks.create({
      ...sample,
      isTitleCustom: true,
      categorySource: 'manual',
      metadataStatus: 'fetched',
      tags: [SAMPLE_TAG],
    });
    if (created && isPinned) {
      await bookmarks.setPinned(bookmark.id, true);
    }
  }
}
