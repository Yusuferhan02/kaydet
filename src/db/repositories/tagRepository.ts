import type { TagWithCount } from '../../types/query';
import type { RepositoryContext } from './context';

export function createTagRepository({ database }: RepositoryContext) {
  return {
    listWithCounts(): Promise<TagWithCount[]> {
      return database.read((sql) =>
        sql.getAllAsync<TagWithCount>(
          `SELECT t.name AS name, COUNT(bt.bookmark_id) AS count
             FROM tags t JOIN bookmark_tags bt ON bt.tag_id = t.id
            GROUP BY t.id
            ORDER BY count DESC, t.name_normalized ASC`,
          [],
        ),
      );
    },
  };
}

export type TagRepository = ReturnType<typeof createTagRepository>;
