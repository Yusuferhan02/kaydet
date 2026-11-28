import type { BookmarkRepository } from '../../db/repositories/bookmarkRepository';

export type ReviewDecision = 'keep' | 'complete' | 'archive';

export async function applyReviewDecision(
  bookmarks: BookmarkRepository,
  id: string,
  decision: ReviewDecision,
): Promise<() => Promise<void>> {
  if (decision === 'complete') {
    await bookmarks.setCompleted(id, true);
  } else {
    await bookmarks.markViewed(id);
    if (decision === 'archive') {
      await bookmarks.setArchived(id, true);
    }
  }

  return async () => {
    if (decision === 'complete') {
      await bookmarks.setCompleted(id, false);
    } else if (decision === 'archive') {
      await bookmarks.setArchived(id, false);
    }
    await bookmarks.markUnviewed(id);
  };
}
