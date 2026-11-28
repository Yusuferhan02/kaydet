import { useEffect, useState } from 'react';

import { useRepositories } from '../db/DatabaseProvider';
import type { BookmarkWithRelations } from '../types/bookmark';
import { useLibrary } from './AppProvider';

export type BookmarkResult =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; bookmark: BookmarkWithRelations };

export function useBookmark(id: string | null): BookmarkResult {
  const { bookmarks } = useRepositories();
  const revision = useLibrary((state) => state.items);
  const [loaded, setLoaded] = useState<{ id: string; result: BookmarkResult } | null>(null);

  useEffect(() => {
    if (!id) {
      return;
    }
    let active = true;
    bookmarks.getById(id).then(
      (bookmark) => {
        if (active) {
          setLoaded({ id, result: bookmark ? { status: 'ready', bookmark } : { status: 'missing' } });
        }
      },
      () => {
        if (active) {
          setLoaded({ id, result: { status: 'missing' } });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [bookmarks, id, revision]);

  return loaded && loaded.id === id ? loaded.result : { status: 'loading' };
}
