import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Database } from '../src/db/connection';
import { BookmarkNotFoundError, SchemaTooNewError } from '../src/db/errors';
import { migrateDatabase } from '../src/db/migrate';
import { MAX_METADATA_ATTEMPTS } from '../src/db/repositories';
import { createNodeConnection, createTestRepositories } from './helpers/nodeSqlite';

test('migration tekrar çalıştırılabilir ve yeni şemayı reddeder', async () => {
  const connection = createNodeConnection();
  const database = new Database(connection);
  await migrateDatabase(database);
  await migrateDatabase(database);
  assert.equal(connection.raw.prepare('PRAGMA user_version').get()?.user_version, 1);

  connection.raw.exec('PRAGMA user_version = 99');
  await assert.rejects(migrateDatabase(database), SchemaTooNewError);
});

test('başarısız migration hiçbir iz bırakmaz', async () => {
  const connection = createNodeConnection();
  const database = new Database(connection);
  await assert.rejects(
    migrateDatabase(database, [{ version: 1, sql: 'CREATE TABLE a (x); BOZUK SQL;' }]),
  );
  assert.equal(connection.raw.prepare('PRAGMA user_version').get()?.user_version, 0);
  assert.equal(connection.raw.prepare("SELECT 1 FROM sqlite_master WHERE name = 'a'").get(), undefined);
});

test('kayıt oluşturur; aynı bağlantı ikinci kez eklenmez', async () => {
  const { bookmarks } = await createTestRepositories();
  const first = await bookmarks.create({
    url: 'https://youtu.be/abc123?si=1',
    tags: ['#Tatlı', 'tatlı', ' '],
    ingredients: [{ text: '2 su bardağı un' }, { text: '   ' }],
  });
  assert.equal(first.created, true);
  assert.equal(first.bookmark.title, 'YouTube videosu');
  assert.equal(first.bookmark.platform, 'youtube');
  assert.equal(first.bookmark.metadataStatus, 'pending_sync');
  assert.deepEqual(first.bookmark.tags, ['Tatlı']);
  assert.equal(first.bookmark.ingredientCount, 1);

  const second = await bookmarks.create({ url: 'https://www.youtube.com/watch?v=abc123' });
  assert.equal(second.created, false);
  assert.equal(second.bookmark.id, first.bookmark.id);
  assert.equal(await bookmarks.count(), 1);
  assert.equal((await bookmarks.findByUrl('youtube.com/shorts/abc123'))?.id, first.bookmark.id);
});

test('arama başlık, not, malzeme, etiket ve mekân içinde Türkçe duyarsız çalışır', async () => {
  const { bookmarks, ingredients } = await createTestRepositories();
  const { bookmark } = await bookmarks.create({
    url: 'https://example.com/a',
    title: 'Fırında Sütlaç',
    tags: ['Akşam'],
    details: {
      place: {
        name: 'Çiya Sofrası',
        city: 'İstanbul',
        district: 'Kadıköy',
        address: null,
        latitude: null,
        longitude: null,
      },
    },
  });
  await bookmarks.create({ url: 'https://example.com/b', title: 'Başka kayıt' });
  const [ingredient] = await ingredients.add(bookmark.id, [{ text: '1 litre SÜT' }]);
  await bookmarks.update(bookmark.id, { notes: 'Annemin yöntemi' });

  for (const search of ['sutlac', 'AKSAM', 'kadikoy istanbul', 'litre', 'annemin', 'ciya firinda']) {
    const found = await bookmarks.list({ search });
    assert.deepEqual(found.map((item) => item.id), [bookmark.id], search);
  }
  assert.equal(await bookmarks.count({ search: 'sutlac olmayan' }), 0);

  assert.ok(ingredient);
  await ingredients.remove(ingredient.id);
  assert.equal(await bookmarks.count({ search: 'litre' }), 0);
});

test('LIKE joker karakterleri ve tırnaklar düz metin sayılır', async () => {
  const { bookmarks } = await createTestRepositories();
  await bookmarks.create({ url: 'https://example.com/a', title: '%50 indirim' });
  await bookmarks.create({ url: 'https://example.com/b', title: '50 tarif' });
  assert.equal(await bookmarks.count({ search: '%50' }), 1);
  assert.equal(await bookmarks.count({ search: '_' }), 0);
  assert.equal(await bookmarks.count({ search: "'; DROP TABLE bookmarks; --" }), 0);
  assert.equal(await bookmarks.count(), 2);
});

test('filtre, sıralama ve sayfalama birlikte çalışır', async () => {
  const { bookmarks } = await createTestRepositories();
  const recipe = await bookmarks.create({
    url: 'https://instagram.com/p/1',
    category: 'recipe',
    tags: ['hızlı'],
  });
  const place = await bookmarks.create({ url: 'https://tiktok.com/@a/video/2', category: 'place' });
  const video = await bookmarks.create({ url: 'https://youtu.be/3', category: 'watch_read' });
  const ids = async (query: Parameters<typeof bookmarks.list>[0]) =>
    (await bookmarks.list(query)).map((item) => item.id);

  await bookmarks.setPinned(recipe.bookmark.id, true);
  assert.deepEqual(await ids({}), [recipe.bookmark.id, video.bookmark.id, place.bookmark.id]);
  assert.deepEqual(await ids({ pinnedFirst: false, sort: 'oldest', limit: 2 }), [
    recipe.bookmark.id,
    place.bookmark.id,
  ]);
  assert.deepEqual(await ids({ pinnedFirst: false, offset: 2 }), [recipe.bookmark.id]);
  assert.deepEqual(await ids({ categories: ['place', 'watch_read'] }), [
    video.bookmark.id,
    place.bookmark.id,
  ]);
  assert.deepEqual(await ids({ platforms: ['instagram'] }), [recipe.bookmark.id]);
  assert.deepEqual(await ids({ tags: ['HIZLI'] }), [recipe.bookmark.id]);

  await bookmarks.markViewed(place.bookmark.id);
  await bookmarks.setCompleted(video.bookmark.id, true);
  assert.deepEqual(await ids({ review: 'unreviewed' }), [recipe.bookmark.id]);
  assert.deepEqual(await ids({ completion: 'completed' }), [video.bookmark.id]);

  await bookmarks.setArchived(video.bookmark.id, true);
  assert.equal(await bookmarks.count(), 2);
  assert.equal(await bookmarks.count({ archive: 'archived' }), 1);
  assert.equal(await bookmarks.count({ archive: 'all' }), 3);

  const stats = await bookmarks.getStats();
  assert.equal(stats.total, 3);
  assert.equal(stats.active, 2);
  assert.equal(stats.unreviewed, 1);
  assert.equal(stats.completed, 1);
  assert.equal(stats.archived, 1);
  assert.equal(stats.byCategory.recipe, 1);
  assert.equal(stats.byCategory.watch_read, 0);
  assert.equal(stats.byPlatform.tiktok, 1);
});

test('boş arşivde istatistikler sıfırdır', async () => {
  const { bookmarks } = await createTestRepositories();
  const stats = await bookmarks.getStats();
  assert.equal(stats.total, 0);
  assert.equal(stats.pendingSync, 0);
});

test('markViewed ilk zamanı korur; tamamlanmayı geri almak incelendi bilgisini silmez', async () => {
  const { bookmarks } = await createTestRepositories();
  const { bookmark } = await bookmarks.create({ url: 'https://example.com/a' });
  await bookmarks.markViewed(bookmark.id);
  const first = (await bookmarks.getById(bookmark.id))?.viewedAt;
  await bookmarks.markViewed(bookmark.id);
  await bookmarks.setCompleted(bookmark.id, true);
  const reverted = await bookmarks.setCompleted(bookmark.id, false);
  assert.equal(reverted.viewedAt, first);
  assert.equal(reverted.completedAt, null);
  assert.equal((await bookmarks.markUnviewed(bookmark.id)).viewedAt, null);
});

test('metadata kullanıcının başlığını, kategorisini ve listesini ezmez', async () => {
  const { bookmarks } = await createTestRepositories();
  const { bookmark } = await bookmarks.create({
    url: 'https://example.com/a',
    ingredients: [{ text: 'elle eklenen' }],
  });
  await bookmarks.update(bookmark.id, { title: 'Benim başlığım', category: 'recipe' });

  const result = await bookmarks.applyMetadata(bookmark.id, {
    status: 'fetched',
    title: 'Siteden gelen',
    description: 'Açıklama',
    imageUrl: 'https://example.com/kapak.jpg',
    category: 'product',
    ingredients: [{ text: 'otomatik', source: 'auto' }],
  });
  assert.equal(result.title, 'Benim başlığım');
  assert.equal(result.category, 'recipe');
  assert.equal(result.description, 'Açıklama');
  assert.equal(result.imageUrl, 'https://example.com/kapak.jpg');
  assert.equal(result.metadataStatus, 'fetched');
  assert.deepEqual(result.ingredients.map((item) => item.text), ['elle eklenen']);
});

test('metadata boş alanları doldurur ve boş yanıt mevcut veriyi silmez', async () => {
  const { bookmarks } = await createTestRepositories();
  const { bookmark } = await bookmarks.create({
    url: 'https://example.com/a',
    details: {
      place: {
        name: 'Kullanıcının adı',
        city: null,
        district: null,
        address: null,
        latitude: null,
        longitude: null,
      },
    },
  });
  const enriched = await bookmarks.applyMetadata(bookmark.id, {
    status: 'fetched',
    title: 'Gerçek başlık',
    category: 'place',
    details: {
      place: {
        name: 'Başka ad',
        city: 'İzmir',
        district: null,
        address: null,
        latitude: 38.4,
        longitude: 27.1,
      },
    },
    ingredients: [{ text: 'otomatik', source: 'auto' }],
  });
  assert.equal(enriched.title, 'Gerçek başlık');
  assert.equal(enriched.category, 'place');
  assert.equal(enriched.details.place?.name, 'Kullanıcının adı');
  assert.equal(enriched.details.place?.city, 'İzmir');
  assert.equal(enriched.ingredientCount, 1);

  const empty = await bookmarks.applyMetadata(bookmark.id, {
    status: 'fallback',
    title: '  ',
    description: null,
    error: 'zaman aşımı',
  });
  assert.equal(empty.title, 'Gerçek başlık');
  assert.equal(empty.metadataError, 'zaman aşımı');
  assert.equal(empty.ingredientCount, 1);
});

test('çevrimdışı kuyruk deneme sınırını uygular ve yeniden sıraya alınabilir', async () => {
  const { bookmarks } = await createTestRepositories();
  const older = await bookmarks.create({ url: 'https://example.com/1' });
  const newer = await bookmarks.create({ url: 'https://example.com/2' });
  assert.deepEqual(
    (await bookmarks.listPendingSync()).map((item) => item.id),
    [older.bookmark.id, newer.bookmark.id],
  );
  for (let attempt = 0; attempt < MAX_METADATA_ATTEMPTS; attempt += 1) {
    await bookmarks.recordSyncFailure(older.bookmark.id, 'ağ yok');
  }
  assert.deepEqual(
    (await bookmarks.listPendingSync()).map((item) => item.id),
    [newer.bookmark.id],
  );
  await bookmarks.requeueMetadata(older.bookmark.id);
  assert.equal((await bookmarks.listPendingSync()).length, 2);
});

test('silme ilişkili satırları temizler ve bildirim kimliklerini döndürür', async () => {
  const { bookmarks, reminders, tags, connection } = await createTestRepositories();
  const { bookmark } = await bookmarks.create({
    url: 'https://example.com/a',
    tags: ['geçici'],
    ingredients: [{ text: 'un' }],
  });
  await reminders.create({
    bookmarkId: bookmark.id,
    notificationId: 'bildirim-1',
    message: 'Dene',
    scheduledAt: 999_999,
  });
  assert.equal((await reminders.listUpcoming()).length, 1);

  assert.deepEqual(await bookmarks.delete(bookmark.id), {
    deleted: true,
    notificationIds: ['bildirim-1'],
  });
  for (const table of ['ingredients', 'bookmark_tags', 'reminders', 'tags']) {
    assert.equal(connection.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n, 0, table);
  }
  assert.deepEqual(await tags.listWithCounts(), []);
  assert.equal((await bookmarks.delete(bookmark.id)).deleted, false);
});

test('olmayan kayıt güncellenirse anlamlı hata verir', async () => {
  const { bookmarks, ingredients } = await createTestRepositories();
  await assert.rejects(bookmarks.setPinned('yok', true), BookmarkNotFoundError);
  await assert.rejects(bookmarks.update('yok', { notes: 'x' }), BookmarkNotFoundError);
  await assert.rejects(ingredients.add('yok', [{ text: 'un' }]), BookmarkNotFoundError);
});

test('eş zamanlı yazmalar sıraya girer; hatalı transaction geri alınır', async () => {
  const { bookmarks, database } = await createTestRepositories();
  const results = await Promise.all(
    Array.from({ length: 10 }, () => bookmarks.create({ url: 'https://example.com/ayni' })),
  );
  assert.equal(results.filter((result) => result.created).length, 1);

  await assert.rejects(
    database.write(async (sql) => {
      await sql.runAsync('DELETE FROM bookmarks', []);
      throw new Error('yarıda kaldı');
    }),
    /yarıda kaldı/,
  );
  assert.equal(await bookmarks.count(), 1);
});

test('ayarlar varsayılanla birleşir; bozuk değer yok sayılır', async () => {
  const { settings, connection } = await createTestRepositories();
  assert.equal((await settings.getAll()).themePreference, 'dark');
  await settings.set('themePreference', 'light');
  await settings.set('themePreference', 'system');
  connection.raw.exec(
    `INSERT INTO settings VALUES ('viewMode', '"karo"'), ('onboardingCompleted', '{bozuk')`,
  );
  const all = await settings.getAll();
  assert.equal(all.themePreference, 'system');
  assert.equal(all.viewMode, 'masonry');
  assert.equal(all.onboardingCompleted, false);
});
