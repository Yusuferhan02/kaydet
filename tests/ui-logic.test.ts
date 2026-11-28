import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { actionSummary, formatPrice } from '../src/components/cards/cardSummary';
import { addSampleContent, SAMPLE_COUNT } from '../src/services/samples/sampleContent';
import { findClipboardCandidate } from '../src/services/sync/clipboardCandidate';
import { chipQuery, visibleChips } from '../src/store/chips';
import { createLibraryStore } from '../src/store/libraryStore';
import { darkColors, lightColors } from '../src/theme/tokens';
import type { BookmarkListItem } from '../src/types/bookmark';
import { createTestRepositories } from './helpers/nodeSqlite';

async function itemFor(
  input: Parameters<Awaited<ReturnType<typeof createTestRepositories>>['bookmarks']['create']>[0],
  completed = false,
): Promise<BookmarkListItem> {
  const { bookmarks } = await createTestRepositories();
  const { bookmark } = await bookmarks.create(input);
  return completed ? bookmarks.setCompleted(bookmark.id, true) : bookmark;
}

describe('actionSummary', () => {
  const url = 'https://example.com/a';

  it('tarifte malzeme sayısını ve işaretlenenleri gösterir', async () => {
    const ingredients = [{ text: 'un' }, { text: 'süt', isChecked: true }];
    assert.equal(
      actionSummary(await itemFor({ url, category: 'recipe', ingredients: [{ text: 'un' }] })),
      '1 malzeme',
    );
    assert.equal(actionSummary(await itemFor({ url, category: 'recipe', ingredients })), '1/2 malzeme');
    assert.equal(
      actionSummary(await itemFor({ url, category: 'recipe', ingredients }, true)),
      'Denendi',
    );
  });

  it('mekânda semt ve harita bilgisini gösterir', async () => {
    const place = {
      name: 'Kafe', district: 'Kadıköy', city: 'İstanbul', address: null, latitude: null, longitude: null,
    };
    assert.equal(
      actionSummary(await itemFor({ url, category: 'place', details: { place } })),
      'Kadıköy · Harita',
    );
    assert.equal(
      actionSummary(await itemFor({ url, category: 'place', details: { place } }, true)),
      'Gidildi · Kadıköy',
    );
    assert.equal(actionSummary(await itemFor({ url, category: 'place' })), 'Konum eklenmedi');
  });

  it('üründe fiyatı, izle/oku içeriğinde durumu gösterir', async () => {
    const product = { estimatedPrice: 12499.9, currency: 'TRY' as const, priority: 'medium' as const };
    assert.equal(
      actionSummary(await itemFor({ url, category: 'product', details: { product } })),
      '₺12.499,90 · İstek listesi',
    );
    assert.equal(actionSummary(await itemFor({ url, category: 'product' }, true)), 'Satın alındı');
    assert.equal(
      actionSummary(await itemFor({ url: 'https://youtu.be/a', category: 'watch_read' })),
      'İzlenmedi',
    );
    assert.equal(actionSummary(await itemFor({ url, category: 'watch_read' })), 'Okunmadı');
    assert.equal(actionSummary(await itemFor({ url, category: 'watch_read' }, true)), 'Okundu');
    assert.equal(actionSummary(await itemFor({ url, category: 'education' })), 'Öğrenilecek');
    assert.equal(actionSummary(await itemFor({ url, category: 'other' })), 'İncelenmedi');
  });

  it('fiyatları Türkçe biçimde yazar', () => {
    assert.equal(formatPrice(450, 'TRY'), '₺450');
    assert.equal(formatPrice(1049.5, 'USD'), '$1.049,50');
  });
});

describe('kategori çipleri', () => {
  const byCategory = { recipe: 0, place: 0, product: 0, watch_read: 0, education: 0, other: 0 };

  it('istenen altı çipi sırayla gösterir', () => {
    assert.deepEqual(
      visibleChips(byCategory, 'all').map((chip) => chip.label),
      ['Tümü', 'İncelenmemişler', 'Tarifler', 'Mekânlar', 'Ürünler', 'İzle & Oku'],
    );
  });

  it('Eğitim ve Diğer çiplerini yalnızca kayıt varsa ya da seçiliyse ekler', () => {
    assert.deepEqual(
      visibleChips({ ...byCategory, education: 2 }, 'other').map((chip) => chip.id).slice(6),
      ['education', 'other'],
    );
  });

  it('çipi repository sorgusuna çevirir', () => {
    assert.deepEqual(chipQuery('all'), {});
    assert.deepEqual(chipQuery('unreviewed'), { review: 'unreviewed' });
    assert.deepEqual(chipQuery('place'), { categories: ['place'] });
  });
});

describe('findClipboardCandidate', () => {
  const never = async () => false;

  it('metindeki bağlantıyı önerir', async () => {
    const candidate = await findClipboardCandidate('Bak: https://youtu.be/abc?si=1', never, new Set());
    assert.equal(candidate?.platform, 'youtube');
    assert.equal(candidate?.normalizedUrl, 'https://youtube.com/watch?v=abc');
  });

  it('kayıtlı, daha önce kapatılmış ya da bağlantı olmayan metni önermez', async () => {
    assert.equal(await findClipboardCandidate('merhaba', never, new Set()), null);
    assert.equal(await findClipboardCandidate('', never, new Set()), null);
    assert.equal(await findClipboardCandidate('https://example.com/a', async () => true, new Set()), null);
    assert.equal(
      await findClipboardCandidate('https://example.com/a', never, new Set(['https://example.com/a'])),
      null,
    );
  });

  it('şifre sıfırlama gibi gizli anahtar taşıyan bağlantıları önermez', async () => {
    for (const url of [
      'https://example.com/reset-password?token=abc',
      'https://example.com/a?access_token=abc',
      'https://user:pass@example.com/',
    ]) {
      assert.equal(await findClipboardCandidate(url, never, new Set()), null, url);
    }
  });
});

describe('örnek içerik', () => {
  it('her ana kategoriden kayıt ekler ve ikinci kez çoğaltmaz', async () => {
    const { bookmarks } = await createTestRepositories();
    await addSampleContent(bookmarks);
    await addSampleContent(bookmarks);
    const stats = await bookmarks.getStats();
    assert.equal(stats.total, SAMPLE_COUNT);
    assert.equal(stats.pendingSync, 0);
    for (const category of ['recipe', 'place', 'product', 'watch_read', 'education'] as const) {
      assert.ok(stats.byCategory[category] >= 1, category);
    }
  });
});

describe('libraryStore', () => {
  async function setup() {
    const repositories = await createTestRepositories();
    return { repositories, store: createLibraryStore(repositories) };
  }

  it('ayarları ve kayıtları yükler', async () => {
    const { repositories, store } = await setup();
    await repositories.settings.set('viewMode', 'list');
    await repositories.bookmarks.create({ url: 'https://example.com/1', category: 'recipe' });
    await store.getState().hydrate();
    const state = store.getState();
    assert.equal(state.status, 'ready');
    assert.equal(state.settings.viewMode, 'list');
    assert.equal(state.items.length, 1);
    assert.equal(state.stats?.unreviewed, 1);
  });

  it('çip değişince listeyi süzer; eski istek yeni sonucu ezmez', async () => {
    const { repositories, store } = await setup();
    await repositories.bookmarks.create({ url: 'https://example.com/1', category: 'recipe' });
    await repositories.bookmarks.create({ url: 'https://example.com/2', category: 'place' });
    await store.getState().hydrate();
    const first = store.getState().setChip('recipe');
    const second = store.getState().setChip('place');
    await Promise.all([first, second]);
    assert.equal(store.getState().chipId, 'place');
    assert.deepEqual(store.getState().items.map((item) => item.category), ['place']);
  });

  it('görünüm ve tema tercihini kalıcı yazar', async () => {
    const { repositories, store } = await setup();
    await store.getState().hydrate();
    await store.getState().updateSetting('viewMode', 'list');
    await store.getState().updateSetting('themePreference', 'light');
    const saved = await repositories.settings.getAll();
    assert.equal(saved.viewMode, 'list');
    assert.equal(saved.themePreference, 'light');
  });

  it('sabitleme, inceleme ve silme sonrası listeyi tazeler', async () => {
    const { repositories, store } = await setup();
    const { bookmark } = await repositories.bookmarks.create({ url: 'https://example.com/1' });
    await store.getState().hydrate();
    await store.getState().togglePinned(bookmark.id, true);
    assert.equal(store.getState().items[0]?.isPinned, true);
    await store.getState().setReviewed(bookmark.id, true);
    assert.equal(store.getState().stats?.unreviewed, 0);
    await store.getState().setReviewed(bookmark.id, false);
    assert.equal(store.getState().stats?.unreviewed, 1);
    await store.getState().remove(bookmark.id);
    assert.equal(store.getState().items.length, 0);
  });

  it('okuma hatasında hata durumuna geçer', async () => {
    const { repositories, store } = await setup();
    repositories.connection.raw.close();
    await store.getState().hydrate();
    assert.equal(store.getState().status, 'error');
  });
});

describe('tema', () => {
  it('istenen koyu renkleri kullanır ve iki temada aynı anahtarlar vardır', () => {
    assert.equal(darkColors.background, '#0A0A0C');
    assert.equal(darkColors.card, '#151519');
    assert.equal(darkColors.surface, '#1E1E24');
    assert.equal(darkColors.border, 'rgba(255,255,255,0.08)');
    assert.equal(darkColors.text, '#F5F5F7');
    assert.equal(darkColors.textMuted, '#9A9AA6');
    assert.deepEqual(Object.keys(lightColors).sort(), Object.keys(darkColors).sort());
  });

  it('metin renkleri iki temada da 4.5:1 kontrastı geçer', () => {
    const luminance = (hex: string) => {
      const channels = [1, 3, 5].map((start) => {
        const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
    };
    const contrast = (a: string, b: string) => {
      const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (high! + 0.05) / (low! + 0.05);
    };
    for (const colors of [darkColors, lightColors]) {
      for (const ground of [colors.background, colors.card, colors.surface]) {
        for (const ink of [colors.text, colors.textMuted, ...Object.values(colors.accent)]) {
          assert.ok(contrast(ink, ground) >= 4.5, `${ink} / ${ground} = ${contrast(ink, ground).toFixed(2)}`);
        }
      }
    }
  });
});
