import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { changeCategory } from '../src/services/detail/changeCategory';
import { createTestRepositories } from './helpers/nodeSqlite';

describe('kategoriyi elle değiştirme', () => {
  it('tarife çevrilince paylaşılan metinden alışveriş listesi çıkarılır', async () => {
    const repositories = await createTestRepositories();
    const { bookmark } = await repositories.bookmarks.create({
      url: 'https://www.instagram.com/p/a/',
      sharedText: 'Malzemeler:\n2 adet yumurta\n1 su bardağı süt',
    });
    const updated = await changeCategory(repositories, bookmark.id, 'recipe');
    assert.equal(updated.category, 'recipe');
    assert.equal(updated.categorySource, 'manual');
    assert.equal(updated.ingredients.length, 2);
  });

  it('var olan malzeme listesine dokunmaz', async () => {
    const repositories = await createTestRepositories();
    const { bookmark } = await repositories.bookmarks.create({
      url: 'https://example.com/a',
      sharedText: 'Malzemeler:\n2 adet yumurta',
      ingredients: [{ text: 'elle yazdığım' }],
    });
    const updated = await changeCategory(repositories, bookmark.id, 'recipe');
    assert.deepEqual(updated.ingredients.map((item) => item.text), ['elle yazdığım']);
  });

  it('mekâna çevrilince eksik konum bilgisi doldurulur, girilen bilgi korunur', async () => {
    const repositories = await createTestRepositories();
    const { bookmark } = await repositories.bookmarks.create({
      url: 'https://example.com/b',
      sharedText: '📍 Kadıköy, İstanbul',
    });
    const updated = await changeCategory(repositories, bookmark.id, 'place');
    assert.equal(updated.details.place?.city, 'İstanbul');

    await repositories.bookmarks.update(bookmark.id, {
      details: { place: { ...updated.details.place!, name: 'Benim yerim' } },
    });
    const again = await changeCategory(repositories, bookmark.id, 'place');
    assert.equal(again.details.place?.name, 'Benim yerim');
  });
});
