import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { extractIngredients } from '../src/services/classifier/ingredientExtractor';

const summary = (text: string) =>
  extractIngredients(text).map((item) => [item.quantity, item.unit, item.name]);

describe('extractIngredients', () => {
  it('Türkçe ölçü birimlerini satır satır yakalar', () => {
    const text = `Fırında sütlaç
Malzemeler:
- 1 litre süt
- 1 su bardağı toz şeker
- 2 yemek kaşığı buğday nişastası
- 1/2 çay bardağı pirinç
- 200 gr kaymak
- Bir tutam tuz
Yapılışı:
1. Pirinci 20 dakika haşlayın.`;
    assert.deepEqual(summary(text), [
      [1, 'litre', 'süt'],
      [1, 'su bardağı', 'toz şeker'],
      [2, 'yemek kaşığı', 'buğday nişastası'],
      [0.5, 'çay bardağı', 'pirinç'],
      [200, 'g', 'kaymak'],
      [1, 'tutam', 'tuz'],
    ]);
  });

  it('İngilizce ölçüleri ve unicode kesirleri okur', () => {
    const text = `Ingredients
½ cup sugar
2 tbsp olive oil
1 1/2 cups flour
3 cloves garlic
250ml milk
Instructions
Bake for 25 minutes.`;
    assert.deepEqual(summary(text), [
      [0.5, 'cup', 'sugar'],
      [2, 'tbsp', 'olive oil'],
      [1.5, 'cup', 'flour'],
      [3, 'clove', 'garlic'],
      [250, 'ml', 'milk'],
    ]);
  });

  it('tek satıra virgülle yazılmış paylaşım metnini böler, ondalık virgülü korur', () => {
    assert.deepEqual(
      summary('Malzemeler: 3 yumurta, 1,5 su bardağı un, yarım paket kabartma tozu, vanilya'),
      [
        [3, null, 'yumurta'],
        [1.5, 'su bardağı', 'un'],
        [0.5, 'paket', 'kabartma tozu'],
        [null, null, 'vanilya'],
      ],
    );
  });

  it('birimsiz satırları yalnızca malzeme bölümünde ya da bilinen gıdalarda kabul eder', () => {
    assert.deepEqual(summary('2 yumurta\n3 gün kaldık\n5 yıldızlı otel'), [[2, null, 'yumurta']]);
  });

  it('süre, sıcaklık ve fiyatları malzeme saymaz', () => {
    assert.deepEqual(summary('180 derecede 30 dk pişirin\n1299 TL\n4 kişilik\n100 bin izlenme'), []);
  });

  it('gösterilecek satırda madde işaretini temizler ve tekrarları atar', () => {
    const result = extractIngredients('• 2 adet domates\n• 2 adet domates 🍅');
    assert.equal(result.length, 1);
    assert.equal(result[0]?.text, '2 adet domates');
    assert.equal(result[0]?.source, 'auto');
  });

  it('kase ölçüsünü tanır', () => {
    assert.deepEqual(summary('1 kase kırmızı mercimek'), [[1, 'kase', 'kırmızı mercimek']]);
  });

  it('boş metinde boş liste döner', () => {
    assert.deepEqual(extractIngredients(''), []);
  });
});
