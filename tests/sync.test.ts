import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { AiAnalysis } from '../src/services/ai/geminiService';
import { createMetadataService } from '../src/services/metadata/metadataService';
import { captureLink } from '../src/services/sync/capture';
import { createEnricher } from '../src/services/sync/enrichment';
import { createSyncQueue, retryDelayMs } from '../src/services/sync/syncQueue';
import { createFakeFetch, type FakeReply } from './helpers/fakeFetch';
import { createTestRepositories } from './helpers/nodeSqlite';

const html = (head: string): FakeReply => ({ body: `<html><head>${head}</head></html>` });

async function setup(
  routes: Array<[string, FakeReply]>,
  options: { online?: () => boolean; analyze?: () => Promise<AiAnalysis | null> } = {},
) {
  const repositories = await createTestRepositories();
  const fake = createFakeFetch(routes);
  const enrich = createEnricher({
    bookmarks: repositories.bookmarks,
    metadata: createMetadataService({ fetch: fake.fetch, timeoutMs: 40 }),
    analyzeDeeply: options.analyze,
  });
  // repo saati 1000'den başlıyor, kuyruk saati de aynı ölçekte olmalı
  let time = 2_000;
  const queue = createSyncQueue({
    bookmarks: repositories.bookmarks,
    enrich,
    isOnline: async () => (options.online ? options.online() : true),
    now: () => time,
  });
  return {
    ...repositories,
    enrich,
    queue,
    fake,
    advance: (milliseconds: number) => (time += milliseconds),
  };
}

describe('captureLink', () => {
  it('çevrimdışı olsa da paylaşım metninden başlık, kategori ve alışveriş listesi çıkarır', async () => {
    const { bookmarks } = await setup([]);
    const { bookmark, created } = await captureLink(bookmarks, {
      input: 'Bunu dene https://www.instagram.com/reel/abc/?igsh=1',
      sharedText: 'Browni tarifi\n2 yumurta\n1 su bardağı şeker\n100 gr tereyağı',
    });
    assert.equal(created, true);
    assert.equal(bookmark.title, 'Browni tarifi');
    assert.equal(bookmark.isTitleCustom, false);
    assert.equal(bookmark.category, 'recipe');
    assert.equal(bookmark.ingredientCount, 3);
    assert.equal(bookmark.metadataStatus, 'pending_sync');
  });

  it('bağlantının yanındaki metni açıklama olarak saklar', async () => {
    const { bookmarks } = await setup([]);
    const { bookmark } = await captureLink(bookmarks, {
      input: 'Kadıköy’de harika bir kahveci https://example.com/k',
    });
    assert.equal(bookmark.sharedText, 'Kadıköy’de harika bir kahveci');
    assert.equal(bookmark.category, 'place');
  });
});

describe('enrichment', () => {
  it('JSON-LD tarifini kategoriye ve malzeme listesine çevirir', async () => {
    const { bookmarks, enrich } = await setup([
      ['example.com', html(`<meta property="og:title" content="Mercimek Çorbası">
        <script type="application/ld+json">{"@type":"Recipe","recipeIngredient":["1 su bardağı kırmızı mercimek","1 adet soğan, doğranmış","Tuz"]}</script>`)],
    ]);
    const { bookmark } = await captureLink(bookmarks, { input: 'https://example.com/x' });
    const outcome = await enrich(bookmark.id);
    assert.equal(outcome.kind, 'enriched');
    const stored = await bookmarks.getById(bookmark.id);
    assert.equal(stored?.title, 'Mercimek Çorbası');
    assert.equal(stored?.category, 'recipe');
    assert.deepEqual(
      stored?.ingredients.map((item) => item.text),
      ['1 su bardağı kırmızı mercimek', '1 adet soğan, doğranmış', 'Tuz'],
    );
    assert.equal(stored?.metadataStatus, 'fetched');
  });

  it('elle seçilen kategoriyi korur', async () => {
    const { bookmarks, enrich } = await setup([
      ['trendyol.com', html('<meta property="og:title" content="Kulaklık 999 TL">')],
    ]);
    const { bookmark } = await captureLink(bookmarks, { input: 'https://trendyol.com/a-p-1' });
    await bookmarks.update(bookmark.id, { category: 'education' });
    await enrich(bookmark.id);
    assert.equal((await bookmarks.getById(bookmark.id))?.category, 'education');
  });

  it('derin analiz sonucu yerel tahminin önüne geçer', async () => {
    const { bookmarks, enrich } = await setup(
      [['example.com', html('<meta property="og:title" content="Bir yazı">')]],
      {
        analyze: async () => ({
          category: 'place',
          ingredients: [],
          place: { name: 'Pierre Loti', district: 'Eyüpsultan', city: 'İstanbul', address: null },
          price: null,
        }),
      },
    );
    const { bookmark } = await captureLink(bookmarks, { input: 'https://example.com/y' });
    await enrich(bookmark.id);
    const stored = await bookmarks.getById(bookmark.id);
    assert.equal(stored?.category, 'place');
    assert.equal(stored?.details.place?.name, 'Pierre Loti');
  });

  it('derin analiz hata verirse yerel sonuç yine kaydedilir', async () => {
    const { bookmarks, enrich } = await setup(
      [['example.com', html('<meta property="og:title" content="Kek tarifi">')]],
      {
        analyze: async () => {
          throw new Error('kota doldu');
        },
      },
    );
    const { bookmark } = await captureLink(bookmarks, { input: 'https://example.com/z' });
    const outcome = await enrich(bookmark.id);
    assert.ok(outcome.kind === 'enriched');
    assert.equal(outcome.analysisError, 'kota doldu');
    assert.equal(outcome.bookmark.category, 'recipe');
  });
});

describe('syncQueue', () => {
  it('bekleyen kayıtları işler', async () => {
    const { bookmarks, queue } = await setup([
      ['example.com', html('<meta property="og:title" content="Sayfa">')],
    ]);
    await captureLink(bookmarks, { input: 'https://example.com/1' });
    await captureLink(bookmarks, { input: 'https://example.com/2' });
    assert.deepEqual(await queue.processPending(), { processed: 2, failed: 0, offline: false });
    assert.equal((await bookmarks.getStats()).pendingSync, 0);
  });

  it('çevrimdışıyken hiçbir istek göndermez ve deneme hakkı harcamaz', async () => {
    const { bookmarks, queue, fake } = await setup([], { online: () => false });
    const { bookmark } = await captureLink(bookmarks, { input: 'https://example.com/1' });
    assert.deepEqual(await queue.processPending(), { processed: 0, failed: 0, offline: true });
    assert.equal(fake.requests.length, 0);
    assert.equal((await bookmarks.getById(bookmark.id))?.metadataAttempts, 0);
  });

  it('işlem sırasında bağlantı koparsa durur ve deneme saymaz', async () => {
    let online = true;
    const { bookmarks, queue } = await setup(
      [['example.com', { error: new TypeError('Network request failed') }]],
      {
        online: () => {
          const current = online;
          online = false;
          return current;
        },
      },
    );
    const { bookmark } = await captureLink(bookmarks, { input: 'https://example.com/1' });
    assert.deepEqual(await queue.processPending(), { processed: 0, failed: 0, offline: true });
    assert.equal((await bookmarks.getById(bookmark.id))?.metadataAttempts, 0);
  });

  it('geçici hatadan sonra bekleme süresi dolmadan yeniden denemez', async () => {
    const { bookmarks, queue, fake, advance } = await setup([['example.com', { status: 503 }]]);
    await captureLink(bookmarks, { input: 'https://example.com/1' });
    assert.equal((await queue.processPending()).failed, 1);
    const sent = fake.requests.length;
    await queue.processPending();
    assert.equal(fake.requests.length, sent);
    advance(24 * 60 * 60 * 1000);
    await queue.processPending();
    assert.ok(fake.requests.length > sent);
  });

  it('aynı anda gelen çağrılar kaydı iki kez işlemez', async () => {
    const { bookmarks, queue, fake } = await setup([
      ['example.com', html('<meta property="og:title" content="Sayfa">')],
    ]);
    await captureLink(bookmarks, { input: 'https://example.com/1' });
    await Promise.all([queue.processPending(), queue.processPending()]);
    assert.equal(fake.requests.length, 1);
  });

  it('bekleme süresi katlanarak artar ve sınırlanır', () => {
    assert.equal(retryDelayMs(0), 0);
    assert.equal(retryDelayMs(1), 30_000);
    assert.equal(retryDelayMs(3), 120_000);
    assert.equal(retryDelayMs(20), 30 * 60_000);
  });
});
