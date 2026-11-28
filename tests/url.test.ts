import assert from 'node:assert/strict';
import { test } from 'node:test';

import { foldText } from '../src/utils/text';
import { extractFirstUrl, InvalidUrlError, parseLink } from '../src/utils/url';

test('paylaşım metninden bağlantıyı ayıklar ve noktalama işaretlerini atar', () => {
  assert.equal(
    extractFirstUrl('Şu tarife bak: https://www.instagram.com/p/AbC/?igsh=1, harika'),
    'https://www.instagram.com/p/AbC/?igsh=1',
  );
  assert.equal(extractFirstUrl('(bkz. https://site.com/a).'), 'https://site.com/a');
  assert.equal(
    extractFirstUrl('https://tr.wikipedia.org/wiki/Kadife_(kumaş)'),
    'https://tr.wikipedia.org/wiki/Kadife_(kumaş)',
  );
  assert.equal(extractFirstUrl('bağlantı yok'), null);
});

test('platformu alan adından tanır, benzer adlara aldanmaz', () => {
  assert.equal(parseLink('https://vm.tiktok.com/ZM123/').platform, 'tiktok');
  assert.equal(parseLink('https://twitter.com/a/status/1').platform, 'x');
  assert.equal(parseLink('youtu.be/abc123').platform, 'youtube');
  assert.equal(parseLink('https://notx.com/post').platform, 'web');
  assert.equal(parseLink('https://instagram.com.evil.example/p/1').platform, 'web');
});

test('aynı içeriğin farklı bağlantı biçimleri tek kayda iner', () => {
  const youtube = [
    'https://youtu.be/dQw4w9WgXcQ?si=abc',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&feature=share',
    'https://m.youtube.com/shorts/dQw4w9WgXcQ',
  ].map((url) => parseLink(url).normalizedUrl);
  assert.equal(new Set(youtube).size, 1);

  assert.equal(
    parseLink('http://www.instagram.com/p/AbC/?igsh=zz&utm_source=x').normalizedUrl,
    'https://instagram.com/p/AbC',
  );
  assert.equal(
    parseLink('https://twitter.com/u/status/9?s=20&t=q').normalizedUrl,
    'https://x.com/u/status/9',
  );
});

test('genel sitelerde anlamlı parametreler korunur ve sıralanır', () => {
  assert.equal(
    parseLink('https://shop.example.com/item?t=2&id=5&utm_medium=a#yorumlar').normalizedUrl,
    'https://shop.example.com/item?id=5&t=2',
  );
});

test('geçersiz girdiler hata verir', () => {
  for (const input of ['', 'merhaba', 'javascript:alert(1)', 'https://localhost', 'ftp://a.com']) {
    assert.throws(() => parseLink(input), InvalidUrlError, input);
  }
});

test('Türkçe karakterler arama için sadeleştirilir', () => {
  assert.equal(foldText('İSTANBUL  Kadıköy'), 'istanbul kadikoy');
  assert.equal(foldText('IŞIK Çiğ Köfte'), 'isik cig kofte');
});
