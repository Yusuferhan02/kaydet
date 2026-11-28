import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BackupError, parseBackup } from '../src/services/backup/backupFormat';
import { createBackup, restoreBackup } from '../src/services/backup/backupService';
import { reminderMessage, reminderPresets } from '../src/services/reminders/reminderPlan';
import {
  createReminderService,
  type NotificationPort,
  type ScheduleRequest,
} from '../src/services/reminders/reminderService';
import { applyReviewDecision } from '../src/services/review/reviewActions';
import { shouldShowOnboarding } from '../src/store/onboarding';
import { DEFAULT_SETTINGS } from '../src/types/settings';
import { createTestRepositories } from './helpers/nodeSqlite';

function fakePort(isAllowed = true) {
  const scheduled = new Map<string, ScheduleRequest>();
  let sequence = 0;
  const port: NotificationPort = {
    ensurePermission: async () => isAllowed,
    schedule: async (request) => {
      const id = `n${(sequence += 1)}`;
      scheduled.set(id, request);
      return id;
    },
    cancel: async (id) => {
      scheduled.delete(id);
    },
  };
  return { port, scheduled };
}

describe('hatırlatma zamanları', () => {
  // 25.11.2026 çarşamba
  const wednesday = new Date(2026, 10, 25, 14, 30);
  const byId = (now: Date) =>
    new Map(reminderPresets(now).map((preset) => [preset.id, preset.date]));

  it('öğleden sonra tüm seçenekleri doğru tarihe kurar', () => {
    const presets = byId(wednesday);
    assert.deepEqual(presets.get('in_1_hour'), new Date(2026, 10, 25, 15, 30));
    assert.deepEqual(presets.get('tonight'), new Date(2026, 10, 25, 19, 0));
    assert.deepEqual(presets.get('tomorrow'), new Date(2026, 10, 26, 10, 0));
    assert.deepEqual(presets.get('weekend'), new Date(2026, 10, 28, 11, 0));
    assert.deepEqual(presets.get('next_week'), new Date(2026, 11, 2, 10, 0));
  });

  it('akşam geç saatte "bu akşam" sunulmaz', () => {
    assert.equal(byId(new Date(2026, 10, 25, 18, 5)).has('tonight'), false);
  });

  it('cumartesi öğleden sonra hafta sonu bir sonraki cumartesidir', () => {
    assert.deepEqual(byId(new Date(2026, 10, 28, 13, 0)).get('weekend'), new Date(2026, 11, 5, 11, 0));
    assert.deepEqual(byId(new Date(2026, 10, 28, 8, 0)).get('weekend'), new Date(2026, 10, 28, 11, 0));
  });

  it('metni kategoriye göre seçer', () => {
    assert.equal(reminderMessage('recipe', 'web', 'weekend'), 'Bu tarifi hafta sonu dene');
    assert.equal(reminderMessage('recipe', 'web', 'tomorrow'), 'Bu tarifi denemeyi unutma');
    assert.equal(reminderMessage('place', 'web', 'weekend'), 'Bu mekânı unutma');
    assert.equal(reminderMessage('watch_read', 'youtube', 'tonight'), 'Bunu izlemeyi unutma');
    assert.equal(reminderMessage('watch_read', 'web', 'tonight'), 'Bunu okumayı unutma');
  });
});

describe('hatırlatıcı servisi', () => {
  async function setup(isAllowed = true) {
    const repositories = await createTestRepositories();
    const { bookmark } = await repositories.bookmarks.create({
      url: 'https://example.com/a',
      title: 'Sütlaç',
    });
    const device = fakePort(isAllowed);
    const service = createReminderService({
      reminders: repositories.reminders,
      port: device.port,
      now: () => 10_000,
    });
    return { ...repositories, bookmark, service, device };
  }

  it('bildirimi kurar ve kaydeder; yenisi eskisinin yerini alır', async () => {
    const { service, bookmark, device, reminders } = await setup();
    await service.set(bookmark, 'İlk', 20_000);
    const second = await service.set(bookmark, 'İkinci', 30_000);
    assert.equal(second.kind, 'scheduled');
    assert.deepEqual([...device.scheduled.values()].map((item) => item.body), ['İkinci']);
    assert.deepEqual((await reminders.listByBookmark(bookmark.id)).map((item) => item.message), ['İkinci']);
    assert.equal([...device.scheduled.values()][0]?.title, 'Sütlaç');
  });

  it('izin yoksa ya da zaman geçmişse hiçbir şey yazmaz', async () => {
    const denied = await setup(false);
    assert.equal((await denied.service.set(denied.bookmark, 'x', 20_000)).kind, 'denied');
    assert.deepEqual(await denied.reminders.listByBookmark(denied.bookmark.id), []);

    const allowed = await setup();
    assert.equal((await allowed.service.set(allowed.bookmark, 'x', 9_999)).kind, 'past');
    assert.equal(allowed.device.scheduled.size, 0);
  });

  it('iptal hem bildirimi hem kaydı kaldırır', async () => {
    const { service, bookmark, device, reminders } = await setup();
    await service.set(bookmark, 'x', 20_000);
    await service.clear(bookmark.id);
    assert.equal(device.scheduled.size, 0);
    assert.deepEqual(await reminders.listByBookmark(bookmark.id), []);
  });
});

describe('yedekleme', () => {
  async function seeded() {
    const repositories = await createTestRepositories();
    const { bookmark } = await repositories.bookmarks.create({
      url: 'https://youtu.be/abc123',
      title: 'Kek',
      category: 'recipe',
      categorySource: 'manual',
      notes: 'az şekerli',
      tags: ['tatlı'],
      ingredients: [{ text: '2 yumurta', isChecked: true }, { text: 'un' }],
      details: { product: { estimatedPrice: 5, currency: 'USD', priority: 'high' } },
    });
    await repositories.bookmarks.setPinned(bookmark.id, true);
    await repositories.bookmarks.setCompleted(bookmark.id, true);
    await repositories.bookmarks.setArchived(bookmark.id, true);
    await repositories.reminders.create({
      bookmarkId: bookmark.id,
      notificationId: 'eski',
      message: 'dene',
      scheduledAt: 50_000,
    });
    await repositories.settings.set('themePreference', 'light');
    await repositories.settings.set('deepAnalysisEnabled', true);
    return { repositories, bookmark };
  }

  function reminderServiceFor(repositories: Awaited<ReturnType<typeof createTestRepositories>>) {
    const device = fakePort();
    return {
      device,
      service: createReminderService({
        reminders: repositories.reminders,
        port: device.port,
        now: () => 10_000,
      }),
    };
  }

  it('dışa aktarılan her alan boş bir arşive aynen geri gelir', async () => {
    const source = await seeded();
    const backup = await createBackup(source.repositories, new Date(2026, 10, 28));
    assert.equal(backup.fileName, 'kaydet-yedek-2026-11-28.json');
    assert.equal(backup.count, 1);
    assert.doesNotMatch(backup.json, /apiKey|deepAnalysis|eski/);

    const target = await createTestRepositories();
    const { device, service } = reminderServiceFor(target);
    const summary = await restoreBackup(target, service, backup.json);
    assert.deepEqual(summary, { added: 1, skipped: 0, invalid: 0, reminders: 1 });

    const [item] = await target.bookmarks.list({ archive: 'all' });
    const original = await source.repositories.bookmarks.getById(source.bookmark.id);
    const restored = await target.bookmarks.getById(item!.id);
    for (const key of [
      'url', 'title', 'category', 'categorySource', 'notes', 'platform', 'details',
      'isPinned', 'isArchived', 'viewedAt', 'completedAt', 'createdAt', 'updatedAt', 'tags',
    ] as const) {
      assert.deepEqual(restored?.[key], original?.[key], key);
    }
    assert.deepEqual(
      restored?.ingredients.map((entry) => [entry.text, entry.isChecked]),
      [['2 yumurta', true], ['un', false]],
    );
    assert.equal(device.scheduled.size, 1);
    assert.equal((await target.settings.getAll()).themePreference, 'light');
    assert.equal((await target.settings.getAll()).deepAnalysisEnabled, false);
    assert.equal((await target.bookmarks.list({ search: 'yumurta', archive: 'all' })).length, 1);
  });

  it('var olan kayıtların üzerine yazmaz ve ikinci yüklemede çoğaltmaz', async () => {
    const source = await seeded();
    const backup = await createBackup(source.repositories, new Date());
    await source.repositories.bookmarks.update(source.bookmark.id, { notes: 'yeni not' });
    const { service } = reminderServiceFor(source.repositories);
    const summary = await restoreBackup(source.repositories, service, backup.json);
    assert.deepEqual(summary, { added: 0, skipped: 1, invalid: 0, reminders: 0 });
    assert.equal((await source.repositories.bookmarks.getById(source.bookmark.id))?.notes, 'yeni not');
  });

  it('bozuk dosyaları anlaşılır hatayla reddeder', () => {
    for (const text of [
      'bozuk',
      '[]',
      '{"app":"baska","formatVersion":1,"bookmarks":[]}',
      '{"app":"kaydet","formatVersion":99,"bookmarks":[]}',
      '{"app":"kaydet","formatVersion":1}',
    ]) {
      assert.throws(() => parseBackup(text), BackupError, text);
    }
  });

  it('tehlikeli ve geçersiz girdileri ayıklar', () => {
    const parsed = parseBackup(
      JSON.stringify({
        app: 'kaydet',
        formatVersion: 1,
        bookmarks: [
          null,
          { url: 'javascript:alert(1)' },
          { url: 'file:///etc/passwd' },
          {
            url: 'https://example.com/ok',
            title: 42,
            category: 'bilinmeyen',
            imageUrl: 'file:///x.png',
            createdAt: -5,
            tags: 'tek',
            ingredients: [{ text: 7 }, { text: 'un', quantity: 'iki' }],
            reminders: [{ message: 'x', scheduledAt: 'yarın' }],
          },
        ],
      }),
    );
    assert.equal(parsed.invalid, 3);
    const [entry] = parsed.bookmarks;
    assert.equal(entry?.category, 'other');
    assert.equal(entry?.imageUrl, null);
    assert.equal(entry?.title, '');
    assert.deepEqual(entry?.tags, []);
    assert.deepEqual(entry?.ingredients.map((item) => [item.text, item.quantity]), [['un', null]]);
    assert.deepEqual(entry?.reminders, []);
    assert.ok((entry?.createdAt ?? 0) > 0);
  });
});

describe('hızlı inceleme', () => {
  for (const decision of ['keep', 'complete', 'archive'] as const) {
    it(`"${decision}" kararı kaydı gelen kutusundan çıkarır ve geri alınabilir`, async () => {
      const { bookmarks } = await createTestRepositories();
      const { bookmark } = await bookmarks.create({ url: 'https://example.com/a' });

      const undo = await applyReviewDecision(bookmarks, bookmark.id, decision);
      assert.equal((await bookmarks.getStats()).unreviewed, 0);
      const after = await bookmarks.getById(bookmark.id);
      assert.equal(after?.completedAt !== null, decision === 'complete');
      assert.equal(after?.isArchived, decision === 'archive');

      await undo();
      assert.equal((await bookmarks.getStats()).unreviewed, 1);
    });
  }
});

describe('tanıtım ekranı', () => {
  const stats = (total: number) => ({ total }) as Parameters<typeof shouldShowOnboarding>[1];

  it('yalnızca boş arşivle ilk açılışta görünür', () => {
    assert.equal(shouldShowOnboarding({ ...DEFAULT_SETTINGS }, stats(0)), true);
    assert.equal(shouldShowOnboarding({ ...DEFAULT_SETTINGS }, stats(3)), false);
    assert.equal(shouldShowOnboarding({ ...DEFAULT_SETTINGS, onboardingCompleted: true }, stats(0)), false);
    assert.equal(shouldShowOnboarding({ ...DEFAULT_SETTINGS }, null), false);
  });
});
