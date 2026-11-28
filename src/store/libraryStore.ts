import { createStore } from 'zustand/vanilla';

import type { Repositories } from '../db/repositories';
import { addSampleContent } from '../services/samples/sampleContent';
import { captureLink, type CaptureRequest } from '../services/sync/capture';
import type { CreateBookmarkResult } from '../db/repositories/bookmarkRepository';
import type { BookmarkListItem } from '../types/bookmark';
import type { BookmarkStats } from '../types/query';
import { DEFAULT_SETTINGS, type AppSettings } from '../types/settings';
import { chipQuery, type ChipId } from './chips';

export interface LibraryState {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  settings: AppSettings;
  chipId: ChipId;
  items: BookmarkListItem[];
  stats: BookmarkStats | null;

  hydrate(): Promise<void>;
  refresh(): Promise<void>;
  setChip(chipId: ChipId): Promise<void>;
  updateSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): Promise<void>;
  togglePinned(id: string, isPinned: boolean): Promise<void>;
  setReviewed(id: string, isReviewed: boolean): Promise<void>;
  setCompleted(id: string, isCompleted: boolean): Promise<void>;
  setArchived(id: string, isArchived: boolean): Promise<void>;
  remove(id: string): Promise<string[]>;
  capture(request: CaptureRequest): Promise<CreateBookmarkResult>;
  addSamples(): Promise<void>;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function createLibraryStore(repositories: Repositories) {
  const { bookmarks, settings } = repositories;
  let latestRequest = 0;

  return createStore<LibraryState>()((set, get) => {
    // geç dönen eski sorgu yenisini ezmesin
    async function load(): Promise<void> {
      const request = (latestRequest += 1);
      const [items, stats] = await Promise.all([
        bookmarks.list(chipQuery(get().chipId)),
        bookmarks.getStats(),
      ]);
      if (request === latestRequest) {
        set({ items, stats, status: 'ready', error: null });
      }
    }

    async function refresh(): Promise<void> {
      try {
        await load();
      } catch (error) {
        set({ error: describeError(error), status: get().stats ? 'ready' : 'error' });
      }
    }

    return {
      status: 'loading',
      error: null,
      settings: { ...DEFAULT_SETTINGS },
      chipId: 'all',
      items: [],
      stats: null,

      async hydrate() {
        set({ status: 'loading', error: null });
        try {
          set({ settings: await settings.getAll() });
        } catch (error) {
          set({ status: 'error', error: describeError(error) });
          return;
        }
        await refresh();
      },

      refresh,

      setChip(chipId) {
        set({ chipId });
        return refresh();
      },

      async updateSetting(key, value) {
        const previous = get().settings;
        set({ settings: { ...previous, [key]: value } });
        try {
          await settings.set(key, value);
        } catch (error) {
          set({ settings: previous });
          throw error;
        }
      },

      async togglePinned(id, isPinned) {
        await bookmarks.setPinned(id, isPinned);
        await refresh();
      },

      async setReviewed(id, isReviewed) {
        if (isReviewed) {
          await bookmarks.markViewed(id);
        } else {
          await bookmarks.markUnviewed(id);
        }
        await refresh();
      },

      async setCompleted(id, isCompleted) {
        await bookmarks.setCompleted(id, isCompleted);
        await refresh();
      },

      async setArchived(id, isArchived) {
        await bookmarks.setArchived(id, isArchived);
        await refresh();
      },

      async remove(id) {
        const result = await bookmarks.delete(id);
        await refresh();
        return result.notificationIds;
      },

      async capture(request) {
        const result = await captureLink(bookmarks, request);
        await refresh();
        return result;
      },

      async addSamples() {
        await addSampleContent(bookmarks);
        await refresh();
      },
    };
  });
}

export type LibraryStore = ReturnType<typeof createLibraryStore>;
