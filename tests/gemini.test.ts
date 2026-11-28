import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createGeminiAnalyzer, GeminiError, GEMINI_MODELS } from '../src/services/ai/geminiService';
import { createFakeFetch, type FakeReply } from './helpers/fakeFetch';

const reply = (payload: unknown): FakeReply => ({
  contentType: 'application/json',
  body: JSON.stringify({
    status: 'completed',
    steps: [
      { type: 'thought' },
      { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(payload) }] },
    ],
  }),
});

const INPUT = { url: 'https://example.com', title: 'Başlık', description: '', sharedText: null };

function analyzer(routes: Array<[string, FakeReply]>, key: string | null = 'test-key') {
  const fake = createFakeFetch(routes);
  return { fake, analyze: createGeminiAnalyzer({ fetch: fake.fetch, getApiKey: async () => key, timeoutMs: 40 }) };
}

const failsWith = (kind: GeminiError['kind']) => (error: unknown) =>
  error instanceof GeminiError && error.kind === kind;

describe('geminiService', () => {
  it('anahtarı yalnızca başlıkta gönderir, saklamayı kapatır ve yanıtı doğrular', async () => {
    const { fake, analyze } = analyzer([
      ['/interactions', reply({
        category: 'recipe',
        ingredients: ['2 yumurta', '  ', 5, '1 su bardağı süt'],
        place: { name: null, city: null, district: null, address: null },
        price: { amount: -4, currency: 'XYZ' },
      })],
    ]);
    const result = await analyze(INPUT);
    assert.equal(result.category, 'recipe');
    assert.deepEqual(result.ingredients.map((item) => item.name), ['yumurta', 'süt']);
    assert.equal(result.place, null);
    assert.equal(result.price, null);

    const request = fake.requests[0];
    assert.equal(request?.method, 'POST');
    assert.equal(request?.headers['x-goog-api-key'], 'test-key');
    assert.ok(!request?.url.includes('test-key'));
    const body = JSON.parse(request?.body ?? '{}');
    assert.equal(body.store, false);
    assert.equal(body.model, GEMINI_MODELS[0]);
    assert.equal(body.response_format.mime_type, 'application/json');
    assert.equal(typeof body.system_instruction, 'string');
  });

  it('model bulunamazsa yedek modeli dener', async () => {
    let calls = 0;
    const fake = createFakeFetch([]);
    const ok = createFakeFetch([['/interactions', reply({ category: 'other', ingredients: [] })]]);
    const analyze = createGeminiAnalyzer({
      fetch: (url, init) => ((calls += 1) === 1 ? fake.fetch(url, init) : ok.fetch(url, init)),
      getApiKey: async () => 'k',
    });
    assert.equal((await analyze(INPUT)).category, 'other');
    assert.equal(JSON.parse(ok.requests[0]?.body ?? '{}').model, GEMINI_MODELS[1]);
  });

  it('anahtar yoksa istek göndermez', async () => {
    const { fake, analyze } = analyzer([], null);
    await assert.rejects(analyze(INPUT), failsWith('missing_key'));
    assert.equal(fake.requests.length, 0);
  });

  it('hataları türlerine ayırır', async () => {
    // Google geçersiz anahtarda 400 + dizi dönüyor
    const invalid = analyzer([['/interactions', {
      status: 400,
      body: JSON.stringify([{ error: { code: 400, details: [{ reason: 'API_KEY_INVALID' }] } }]),
    }]]);
    await assert.rejects(invalid.analyze(INPUT), failsWith('invalid_key'));
    await assert.rejects(analyzer([['/interactions', { status: 429 }]]).analyze(INPUT), failsWith('rate_limited'));
    await assert.rejects(analyzer([['/interactions', { status: 500 }]]).analyze(INPUT), failsWith('unavailable'));
    await assert.rejects(analyzer([['/interactions', { hang: true }]]).analyze(INPUT), failsWith('network'));
    await assert.rejects(analyzer([['/interactions', { body: 'düz metin' }]]).analyze(INPUT), failsWith('bad_response'));
    await assert.rejects(analyzer([['/interactions', reply({ category: 'uzay' })]]).analyze(INPUT), failsWith('bad_response'));
  });
});
