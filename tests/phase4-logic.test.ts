import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { completionLabels } from '../src/services/detail/completion';
import { formatShoppingList, missingIngredients } from '../src/services/detail/shoppingList';
import { captureLink } from '../src/services/sync/capture';
import { previewLink } from '../src/services/sync/linkPreview';
import { needsQuickEdit, toCaptureRequest } from '../src/services/sync/shareIntent';
import {
  EMPTY_FILTERS,
  hasActiveFilters,
  searchQuery,
  toggleValue,
} from '../src/store/searchFilters';
import type { Ingredient } from '../src/types/bookmark';
import { createTestRepositories } from './helpers/nodeSqlite';

describe('ekleme panelinin önizlemesi', () => {
  it('bağlantı yoksa kaydetmeye izin vermez', () => {
    assert.equal(previewLink('', ''), null);
    assert.equal(previewLink('merhaba dünya', ''), null);
  });

  it('platformu, kategoriyi ve malzeme sayısını ağ olmadan tahmin eder', () => {
    const preview = previewLink(
      'https://www.instagram.com/reel/abc/',
      'Kolay kek tarifi\nMalzemeler:\n2 adet yumurta\n1 su bardağı un\n1 su bardağı şeker',
    );
    assert.equal(preview?.link.platform, 'instagram');
    assert.equal(preview?.category, 'recipe');
    assert.equal(preview?.ingredientCount, 3);
    assert.equal(preview?.title, 'Kolay kek tarifi');
  });
});

describe('elle seçilen başlık ve kategori', () => {
  it('kullanıcının seçimi korunur ve metadata ile ezilmez', async () => {
    const { bookmarks } = await createTestRepositories();
    const { bookmark } = await captureLink(bookmarks, {
      input: 'https://www.instagram.com/reel/abc/',
      title: '  Hafta sonu keki ',
      category: 'recipe',
    });
    assert.equal(bookmark.title, 'Hafta sonu keki');
    assert.equal(bookmark.isTitleCustom, true);
    assert.equal(bookmark.category, 'recipe');
    assert.equal(bookmark.categorySource, 'manual');
  });

  it('seçim yapılmazsa kategori otomatik kalır', async () => {
    const { bookmarks } = await createTestRepositories();
    const { bookmark } = await captureLink(bookmarks, { input: 'https://example.com/x' });
    assert.equal(bookmark.categorySource, 'auto');
    assert.equal(bookmark.isTitleCustom, false);
  });
});

describe('Paylaş menüsünden gelen veri', () => {
  it('Android metnindeki bağlantıyı ve açıklamayı ayırır', () => {
    const request = toCaptureRequest({
      text: 'Bu tarife bak https://youtu.be/abc123',
      webUrl: 'https://youtu.be/abc123',
      meta: { title: 'Sütlaç' },
    });
    assert.deepEqual(request, {
      input: 'https://youtu.be/abc123',
      sharedText: 'Sütlaç\nBu tarife bak',
    });
  });

  it('yalnızca bağlantı paylaşılırsa açıklama boştur', () => {
    assert.deepEqual(
      toCaptureRequest({ text: 'https://vimeo.com/1', webUrl: 'https://vimeo.com/1', meta: null }),
      { input: 'https://vimeo.com/1', sharedText: null },
    );
  });

  it('iOS yalnızca webUrl verirse onu kullanır; başlık tekrar eklenmez', () => {
    assert.deepEqual(
      toCaptureRequest({ text: null, webUrl: 'https://vimeo.com/1', meta: { title: 'https://vimeo.com/1' } }),
      { input: 'https://vimeo.com/1', sharedText: null },
    );
  });

  it('bağlantı içermeyen paylaşım reddedilir', () => {
    assert.equal(toCaptureRequest({ text: 'sadece yazı', webUrl: null, meta: null }), null);
  });

  it('bilgi alınamayan platformlarda ve belirsiz kategoride hızlı düzenleme önerir', () => {
    assert.equal(needsQuickEdit({ platform: 'instagram', category: 'recipe' }), true);
    assert.equal(needsQuickEdit({ platform: 'tiktok', category: 'recipe' }), true);
    assert.equal(needsQuickEdit({ platform: 'web', category: 'other' }), true);
    assert.equal(needsQuickEdit({ platform: 'youtube', category: 'watch_read' }), false);
  });
});

function ingredient(text: string, isChecked: boolean): Ingredient {
  return {
    id: text,
    bookmarkId: 'b',
    text,
    name: text,
    quantity: null,
    unit: null,
    isChecked,
    source: 'auto',
    position: 0,
    createdAt: 0,
  };
}

describe('alışveriş listesi', () => {
  const items = [ingredient('2 yumurta', false), ingredient('un', true), ingredient('süt', false)];

  it('işaretlenmemiş malzemeler eksiktir', () => {
    assert.deepEqual(missingIngredients(items).map((item) => item.text), ['2 yumurta', 'süt']);
  });

  it('WhatsApp biçimi kalın başlık ve madde imi kullanır', () => {
    assert.equal(
      formatShoppingList('Kek *özel*', items, 'whatsapp'),
      '*Kek özel*\nAlınacaklar:\n• 2 yumurta\n• süt',
    );
  });

  it('Notlar biçimi onay kutulu düz metindir', () => {
    assert.equal(formatShoppingList('Kek', items, 'notes'), 'Kek – alışveriş listesi\n☐ 2 yumurta\n☐ süt');
  });

  it('eksik yoksa liste üretmez', () => {
    assert.equal(formatShoppingList('Kek', [ingredient('un', true)], 'notes'), null);
  });
});

describe('durum etiketleri', () => {
  it('kategoriye ve platforma göre adlandırır', () => {
    assert.deepEqual(completionLabels('place', 'web'), { done: 'Gidildi', open: 'Gidilecek' });
    assert.deepEqual(completionLabels('watch_read', 'youtube'), { done: 'İzlendi', open: 'İzlenecek' });
    assert.deepEqual(completionLabels('watch_read', 'web'), { done: 'Okundu', open: 'Okunacak' });
    assert.deepEqual(completionLabels('product', 'web'), { done: 'Satın alındı', open: 'Alınacak' });
    assert.deepEqual(completionLabels('recipe', 'web'), { done: 'Denendi', open: 'Denenecek' });
  });
});

describe('arama filtreleri', () => {
  it('boş filtre aktif kayıtları listeler', () => {
    assert.equal(hasActiveFilters(EMPTY_FILTERS), false);
    assert.deepEqual(searchQuery(EMPTY_FILTERS), { search: '', platforms: [], categories: [], archive: 'active' });
  });

  it('durumları depo sorgusuna çevirir', () => {
    assert.equal(searchQuery({ ...EMPTY_FILTERS, status: 'unreviewed' }).review, 'unreviewed');
    assert.equal(searchQuery({ ...EMPTY_FILTERS, status: 'open' }).completion, 'open');
    assert.equal(searchQuery({ ...EMPTY_FILTERS, status: 'completed' }).completion, 'completed');
    assert.equal(searchQuery({ ...EMPTY_FILTERS, status: 'archived' }).archive, 'archived');
  });

  it('arama yazılınca arşivdekiler gizlenmez', () => {
    assert.equal(searchQuery({ ...EMPTY_FILTERS, text: 'kek' }).archive, 'all');
  });

  it('platform seçimini açıp kapatır', () => {
    const once = toggleValue(EMPTY_FILTERS.platforms, 'youtube');
    assert.deepEqual(once, ['youtube']);
    assert.deepEqual(toggleValue(once, 'youtube'), []);
    assert.equal(hasActiveFilters({ ...EMPTY_FILTERS, platforms: once }), true);
  });

  it('platform ve metin birlikte süzülür', async () => {
    const { bookmarks } = await createTestRepositories();
    await bookmarks.create({ url: 'https://youtu.be/a1', title: 'Fırında sütlaç' });
    await bookmarks.create({ url: 'https://vimeo.com/2', title: 'Sütlaç videosu' });
    const found = await bookmarks.list(
      searchQuery({ ...EMPTY_FILTERS, text: 'sutlac', platforms: ['vimeo'] }),
    );
    assert.deepEqual(found.map((item) => item.platform), ['vimeo']);
  });
});
