import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decodeHtml } from '../src/services/metadata/charset';
import { parseHtmlMetadata } from '../src/services/metadata/htmlMeta';
import { createMetadataService } from '../src/services/metadata/metadataService';
import { cleanSocialTitle, titleFromText } from '../src/services/metadata/titles';
import { parseLink } from '../src/utils/url';
import { createFakeFetch } from './helpers/fakeFetch';

const page = (head: string) => `<!doctype html><html><head>${head}</head><body></body></html>`;

describe('parseHtmlMetadata', () => {
  it('OpenGraph alanlarını öznitelik sırasından bağımsız okur ve varlıkları çözer', () => {
    const result = parseHtmlMetadata(
      page(`<meta content="Ali&#39;nin &quot;S&uuml;tla&ccedil;&quot; Tarifi" property="og:title">
        <meta property='og:description' content='S&#xFC;t &amp; pirin&#231;'>
        <meta property="og:image" content="/img/a.jpg?x=1&amp;y=2">
        <meta property="og:site_name" content="Lezzet">
        <meta name="author" content="Ali">`),
      'https://example.com/tarif/1',
    );
    assert.equal(result.title, 'Ali\'nin "Sütlaç" Tarifi');
    assert.equal(result.description, 'Süt & pirinç');
    assert.equal(result.imageUrl, 'https://example.com/img/a.jpg?x=1&y=2');
    assert.equal(result.siteName, 'Lezzet');
    assert.equal(result.author, 'Ali');
  });

  it('OpenGraph yoksa title, description ve twitter etiketlerine düşer', () => {
    const result = parseHtmlMetadata(
      page(`<title> Başlık
        </title><meta name="description" content="Açıklama">
        <meta name="twitter:image" content="https://cdn.example.com/t.png">`),
      'https://example.com',
    );
    assert.equal(result.title, 'Başlık');
    assert.equal(result.description, 'Açıklama');
    assert.equal(result.imageUrl, 'https://cdn.example.com/t.png');
  });

  it('JSON-LD yoksa mikroveri malzeme listesini okur', () => {
    const result = parseHtmlMetadata(
      `<div itemscope itemtype="http://schema.org/Recipe"><ul>
        <li itemprop="recipeIngredient" itemprop="recipeIngredient">1 tane <a href="/x">havu&ccedil;</a></li>
        <li itemprop='ingredients'> Karabiber </li></ul></div>`,
      'https://example.com',
    );
    assert.equal(result.structuredType, 'recipe');
    assert.deepEqual(result.recipeIngredients, ['1 tane havuç', 'Karabiber']);
  });

  it('http dışı görsel adreslerini kabul etmez', () => {
    const result = parseHtmlMetadata(
      page('<meta property="og:image" content="javascript:alert(1)">'),
      'https://example.com',
    );
    assert.equal(result.imageUrl, null);
  });

  it('JSON-LD tarifinden malzemeleri, üründen fiyatı okur', () => {
    const recipe = parseHtmlMetadata(
      page(`<script type="application/ld+json">{"@graph":[{"@type":"WebSite"},
        {"@type":["Recipe"],"name":"Mercimek","recipeIngredient":["1 su bardağı mercimek","Tuz"]}]}</script>
        <script type="application/ld+json">{ bozuk</script>`),
      'https://example.com',
    );
    assert.equal(recipe.structuredType, 'recipe');
    assert.deepEqual(recipe.recipeIngredients, ['1 su bardağı mercimek', 'Tuz']);

    const product = parseHtmlMetadata(
      page(`<script type="application/ld+json">[{"@type":"Product","name":"X",
        "offers":[{"@type":"Offer","price":"1299.90","priceCurrency":"TRY"}]}]</script>`),
      'https://example.com',
    );
    assert.equal(product.structuredType, 'product');
    assert.deepEqual(product.price, { amount: 1299.9, currency: 'TRY' });
  });
});

describe('decodeHtml', () => {
  it('windows-1254 sayfalarındaki Türkçe harfleri çözer', () => {
    const head = [...'<meta charset="windows-1254">'].map((char) => char.charCodeAt(0));
    const bytes = new Uint8Array([...head, 0xd0, 0xdd, 0xde, 0xf0, 0xfd, 0xfe, 0xe7, 0x92]);
    assert.ok(decodeHtml(bytes, 'text/html').endsWith('ĞİŞğışç’'));
  });

  it('başlıkta charset yoksa UTF-8 varsayar', () => {
    assert.equal(decodeHtml(new TextEncoder().encode('şğ'), 'text/html'), 'şğ');
  });
});

describe('başlık temizleme', () => {
  it('Instagram sarmalayıcısından açıklamayı çıkarır', () => {
    assert.equal(
      cleanSocialTitle('Ayşe on Instagram: "Fırında sütlaç 🍮\nMalzemeler..."', 'instagram'),
      'Fırında sütlaç',
    );
  });

  it('platformların boş genel başlıklarını atar', () => {
    for (const title of ['Instagram', 'TikTok - Make Your Day', 'Login • Instagram', 'Just a moment...']) {
      assert.equal(cleanSocialTitle(title, 'web'), null, title);
    }
    assert.equal(cleanSocialTitle('jack (@jack) on X', 'x'), null);
  });

  it('paylaşım metninden bağlantı ve etiket içermeyen kısa başlık üretir', () => {
    assert.equal(
      titleFromText('#yemek 😍\nEvde pide nasıl yapılır? https://vm.tiktok.com/x #pide'),
      'Evde pide nasıl yapılır?',
    );
    assert.equal(titleFromText('https://example.com'), null);
    assert.ok((titleFromText('kelime '.repeat(40))?.length ?? 0) <= 91);
  });
});

describe('MetadataService', () => {
  const resolve = (
    routes: Parameters<typeof createFakeFetch>[0],
    url: string,
    sharedText: string | null = null,
  ) => {
    const fake = createFakeFetch(routes);
    const service = createMetadataService({ fetch: fake.fetch, timeoutMs: 40 });
    return service.resolve({ link: parseLink(url), sharedText }).then((result) => ({ result, fake }));
  };

  it('YouTube için oEmbed başlığını sayfa açıklamasıyla birleştirir', async () => {
    const { result, fake } = await resolve(
      [
        ['youtube.com/oembed', {
          contentType: 'application/json',
          body: JSON.stringify({ title: 'Video adı', author_name: 'Kanal', thumbnail_url: 'https://i.ytimg.com/t.jpg', provider_name: 'YouTube' }),
        }],
        ['youtube.com/watch', {
          body: page('<meta property="og:description" content="Uzun açıklama"><meta property="og:title" content="Sayfa adı">'),
        }],
      ],
      'https://youtu.be/abc',
    );
    assert.equal(result.kind, 'resolved');
    assert.ok(result.kind === 'resolved');
    assert.equal(result.status, 'fetched');
    assert.equal(result.title, 'Video adı');
    assert.equal(result.description, 'Uzun açıklama');
    assert.equal(result.imageUrl, 'https://i.ytimg.com/t.jpg');
    assert.equal(result.author, 'Kanal');
    assert.equal(fake.requests.length, 2);
  });

  it('X için oEmbed HTML içinden gönderi metnini okur', async () => {
    const { result, fake } = await resolve(
      [['publish.x.com/oembed', {
        contentType: 'application/json',
        body: JSON.stringify({ author_name: 'jack', provider_name: 'X', html: '<blockquote><p lang="en">just setting up<br>my twttr &amp; more</p>&mdash; jack</blockquote>' }),
      }]],
      'https://twitter.com/jack/status/20',
    );
    assert.ok(result.kind === 'resolved');
    assert.equal(result.description, 'just setting up\nmy twttr & more');
    assert.equal(result.title, 'just setting up');
    assert.ok(fake.requests.some((request) => request.url.includes('url=https%3A%2F%2Fx.com%2Fjack')));
  });

  it('Instagram boş dönerse paylaşım metnine düşer ve çökmez', async () => {
    const { result } = await resolve(
      [['instagram.com', { body: page('<title>Instagram</title>') }]],
      'https://www.instagram.com/p/abc/',
      'Nefis browni tarifi 🍫\n2 yumurta',
    );
    assert.ok(result.kind === 'resolved');
    assert.equal(result.status, 'fallback');
    assert.equal(result.title, 'Nefis browni tarifi');
    assert.equal(result.imageUrl, null);
  });

  it('zaman aşımında ve ağ hatasında yeniden denenmesini ister', async () => {
    const timedOut = await resolve([['example.com', { hang: true }]], 'https://example.com/a');
    assert.equal(timedOut.result.kind, 'retry');
    const offline = await resolve(
      [['example.com', { error: new TypeError('Network request failed') }]],
      'https://example.com/a',
    );
    assert.equal(offline.result.kind, 'retry');
  });

  it('geçici sunucu hatasında yeniden dener, kalıcı hatada fallback verir', async () => {
    const busy = await resolve([['example.com', { status: 503 }]], 'https://example.com/a');
    assert.equal(busy.result.kind, 'retry');
    const gone = await resolve([['example.com', { status: 404 }]], 'https://example.com/a');
    assert.ok(gone.result.kind === 'resolved');
    assert.equal(gone.result.status, 'fallback');
    assert.match(gone.result.error ?? '', /404/);
  });

  it('görsel bağlantısını kapak olarak kullanır', async () => {
    const { result } = await resolve(
      [['example.com', { contentType: 'image/png', body: 'x' }]],
      'https://example.com/a.png',
    );
    assert.ok(result.kind === 'resolved');
    assert.equal(result.imageUrl, 'https://example.com/a.png');
  });

  it('yerel ağ adreslerine istek göndermez', async () => {
    for (const url of ['http://192.168.1.1/admin', 'http://10.0.0.5/', 'http://127.0.0.1/x', 'http://printer.local/']) {
      const { result, fake } = await resolve([], url);
      assert.ok(result.kind === 'resolved', url);
      assert.equal(result.status, 'fallback', url);
      assert.equal(fake.requests.length, 0, url);
    }
  });

  it('kısa bağlantının vardığı son adresi bildirir', async () => {
    const { result } = await resolve(
      [['maps.app.goo.gl', {
        finalUrl: 'https://www.google.com/maps/place/Galata+Kulesi/@41.0256,28.9741,17z',
        body: page('<meta property="og:title" content="Galata Kulesi">'),
      }]],
      'https://maps.app.goo.gl/xyz',
    );
    assert.ok(result.kind === 'resolved');
    assert.match(result.finalUrl, /41\.0256/);
  });
});
