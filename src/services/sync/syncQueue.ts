import { BookmarkNotFoundError } from '../../db/errors';
import type { BookmarkRepository } from '../../db/repositories/bookmarkRepository';
import type { Enricher, EnrichmentOutcome } from './enrichment';

const BASE_RETRY_DELAY_MS = 30_000;
const MAX_RETRY_DELAY_MS = 30 * 60_000;

// üst üste tetiklenince deneme hakkı hemen bitmesin
export function retryDelayMs(attempts: number): number {
  return attempts <= 0
    ? 0
    : Math.min(BASE_RETRY_DELAY_MS * 2 ** (attempts - 1), MAX_RETRY_DELAY_MS);
}

export interface SyncSummary {
  processed: number;
  failed: number;
  offline: boolean;
}

export interface SyncQueueDependencies {
  bookmarks: BookmarkRepository;
  enrich: Enricher;
  isOnline: () => Promise<boolean>;
  now?: () => number;
  onChange?: (outcome: EnrichmentOutcome) => void;
}

export function createSyncQueue({
  bookmarks,
  enrich,
  isOnline,
  now = Date.now,
  onChange,
}: SyncQueueDependencies) {
  let running: Promise<SyncSummary> | null = null;
  let rerunRequested = false;

  async function runOnce(summary: SyncSummary): Promise<void> {
    if (!(await isOnline())) {
      summary.offline = true;
      return;
    }
    const pending = await bookmarks.listPendingSync();
    for (const item of pending) {
      const waitUntil = (item.metadataLastAttemptAt ?? 0) + retryDelayMs(item.metadataAttempts);
      if (waitUntil > now()) {
        continue;
      }
      try {
        const outcome = await enrich(item.id);
        if (outcome.kind === 'retry') {
          if (!(await isOnline())) {
            summary.offline = true;
            return;
          }
          await bookmarks.recordSyncFailure(item.id, outcome.error);
          summary.failed += 1;
        } else if (outcome.kind === 'enriched') {
          summary.processed += 1;
        }
        onChange?.(outcome);
      } catch (error) {
        if (!(error instanceof BookmarkNotFoundError)) {
          await bookmarks.recordSyncFailure(
            item.id,
            error instanceof Error ? error.message : String(error),
          );
          summary.failed += 1;
        }
      }
    }
  }

  async function drain(): Promise<SyncSummary> {
    const summary: SyncSummary = { processed: 0, failed: 0, offline: false };
    do {
      rerunRequested = false;
      await runOnce(summary);
    } while (rerunRequested && !summary.offline);
    return summary;
  }

  return {
    processPending(): Promise<SyncSummary> {
      if (running) {
        rerunRequested = true;
        return running;
      }
      running = drain().finally(() => {
        running = null;
      });
      return running;
    },
  };
}

export type SyncQueue = ReturnType<typeof createSyncQueue>;
