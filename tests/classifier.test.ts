import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { classifyContent } from '../src/services/classifier/smartClassifier';
import { extractPlace } from '../src/services/classifier/placeExtractor';
import { extractPrice } from '../src/services/classifier/priceExtractor';
import { buildMapLinks } from '../src/services/maps/mapLinks';
import type { CategoryId } from '../src/types/bookmark';

const categoryOf = (url: string, title = '', description = ''): CategoryId =>
  classifyContent({ url, title, description }).category;

describe('classifyContent', () => {
  const cases: Array<[CategoryId, string, string, string?]> = [
    ['recipe', 'https://www.nefisyemektarifleri.com/mercimek-corbasi/', ''],
    ['recipe', 'https://instagram.com/p/a1', 'Kolay kek tarifi, fırında 30 dakika'],
    ['recipe', 'https://tiktok.com/@a/video/1', 'Easy creamy pasta recipe'],
    ['place', 'https://maps.app.goo.gl/abc', ''],
    ['place', 'https://instagram.com/p/a2', "Kadıköy'de mutlaka gidilmesi gereken 3. nesil kahveci 📍Moda"],
    ['place', 'https://example.com/a', 'Best hidden cafes to visit in Lisbon - travel guide'],
    ['product', 'https://www.trendyol.com/marka/urun-p-123', ''],
    ['product', 'https://example.com/b', 'Kablosuz kulaklık 1.299 TL indirimde, sepete ekle'],
    ['watch_read', 'https://youtube.com/watch?v=1', 'Yeni film fragmanı'],
    ['watch_read', 'https://medium.com/@x/some-story', 'A long read'],
    ['education', 'https://www.udemy.com/course/react', ''],
    ['education', 'https://youtube.com/watch?v=2', 'TypeScript dersleri: sıfırdan öğren (tutorial)'],
    ['other', 'https://example.com/c', 'Merhaba dünya'],
  ];

  for (const [expected, url, title, description] of cases) {
    it(`${expected}: ${title || url}`, () => {
      assert.equal(categoryOf(url, title, description), expected);
    });
  }

  it('"tarife" ve "evrak" gibi benzer kelimeleri tarif ya da ev sanmaz', () => {
    assert.equal(categoryOf('https://example.com/d', 'Yeni elektrik tarifesi açıklandı'), 'other');
  });

  it('malzeme listesi güçlü bir tarif sinyalidir ve listeyi döndürür', () => {
    const result = classifyContent({
      url: 'https://instagram.com/p/a3',
      sharedText: 'Akşama bunu yapın 😍\n2 yumurta\n1 su bardağı süt\n3 yemek kaşığı un',
    });
    assert.equal(result.category, 'recipe');
    assert.equal(result.ingredients.length, 3);
    assert.ok(result.confidence > 0.6);
  });

  it('tarif olmayan kategoride malzeme döndürmez', () => {
    const result = classifyContent({
      url: 'https://www.trendyol.com/x-p-1',
      title: 'Süt köpürtücü 1 adet',
    });
    assert.deepEqual(result.ingredients, []);
  });

  it('ürün için fiyatı details alanına yazar', () => {
    const result = classifyContent({
      url: 'https://www.hepsiburada.com/x-p-1',
      title: 'Robot süpürge',
      description: 'Sepette 12.499,90 TL',
    });
    assert.deepEqual(result.details.product, {
      estimatedPrice: 12499.9,
      currency: 'TRY',
      priority: 'medium',
    });
  });

  it('mekân için konum bilgisini details alanına yazar', () => {
    const result = classifyContent({
      url: 'https://instagram.com/p/a4',
      sharedText: 'Harika bir kahvaltı mekanı\n📍 Çınaraltı Kafe, Çengelköy',
    });
    assert.equal(result.category, 'place');
    assert.equal(result.details.place?.name, 'Çınaraltı Kafe');
    assert.equal(result.details.place?.district, 'Çengelköy');
    assert.equal(result.details.place?.city, 'İstanbul');
  });
});

describe('extractPlace', () => {
  it('ilçeden şehri çıkarır', () => {
    const place = extractPlace({ text: "Alsancak'ta yeni bir restoran açılmış" });
    assert.equal(place?.district, 'Alsancak');
    assert.equal(place?.city, 'İzmir');
  });

  it('aksansız yazımı tanır', () => {
    assert.equal(extractPlace({ text: 'besiktas sahilde yuruyus' })?.district, 'Beşiktaş');
  });

  it('İngilizce "van" ve "batman" kelimelerini il sanmaz', () => {
    assert.equal(extractPlace({ text: 'my camper van and a batman poster' }), null);
  });

  it('ek almış büyük harfli il adını kabul eder', () => {
    assert.equal(extractPlace({ text: "Van'da kahvaltı" })?.city, 'Van');
  });

  it('Google Maps bağlantısından ad ve koordinat okur', () => {
    const place = extractPlace({
      text: '',
      url: 'https://www.google.com/maps/place/Galata+Kulesi/@41.0256,28.9741,17z',
    });
    assert.equal(place?.name, 'Galata Kulesi');
    assert.equal(place?.latitude, 41.0256);
    assert.equal(place?.longitude, 28.9741);
  });

  it('ipucu yoksa null döner', () => {
    assert.equal(extractPlace({ text: 'güzel bir gün' }), null);
  });
});

describe('extractPrice', () => {
  it('yaygın biçimleri okur', () => {
    assert.deepEqual(extractPrice('Fiyatı ₺1.299,90'), { amount: 1299.9, currency: 'TRY' });
    assert.deepEqual(extractPrice('sadece 450 TL'), { amount: 450, currency: 'TRY' });
    assert.deepEqual(extractPrice('now $1,049.99 only'), { amount: 1049.99, currency: 'USD' });
    assert.deepEqual(extractPrice('20€'), { amount: 20, currency: 'EUR' });
    assert.deepEqual(extractPrice('£15.50'), { amount: 15.5, currency: 'GBP' });
  });

  it('para birimi olmayan sayıyı fiyat saymaz', () => {
    assert.equal(extractPrice('2026 yılında 3 tane'), null);
  });
});

describe('buildMapLinks', () => {
  const place = {
    name: 'Çınaraltı Kafe',
    district: 'Çengelköy',
    city: 'İstanbul',
    address: null,
    latitude: null,
    longitude: null,
  };
  const query = encodeURIComponent('Çınaraltı Kafe, Çengelköy, İstanbul');

  it('Android için geo:, iOS için Apple Maps ve ortak web yedeği üretir', () => {
    assert.deepEqual(buildMapLinks(place, 'android'), {
      primary: `geo:0,0?q=${query}`,
      fallback: `https://www.google.com/maps/search/?api=1&query=${query}`,
    });
    assert.equal(buildMapLinks(place, 'ios')?.primary, `https://maps.apple.com/?q=${query}`);
  });

  it('koordinat varsa onu kullanır', () => {
    const links = buildMapLinks({ ...place, latitude: 41.05, longitude: 29.05 }, 'android');
    assert.equal(links?.primary, `geo:41.05,29.05?q=41.05,29.05(${encodeURIComponent('Çınaraltı Kafe')})`);
  });

  it('hiç bilgi yoksa null döner', () => {
    const empty = { ...place, name: null, district: null, city: null };
    assert.equal(buildMapLinks(empty, 'ios'), null);
  });
});
