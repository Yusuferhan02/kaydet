import type { BookmarkFilter, BookmarkSort } from '../types/query';
import { foldText } from '../utils/text';
import type { SqlValue } from './connection';

const MAX_SEARCH_TERMS = 8;

const SORT_SQL: Readonly<Record<BookmarkSort, string>> = {
  newest: 'b.created_at DESC',
  oldest: 'b.created_at ASC',
  recently_updated: 'b.updated_at DESC',
  title: 'b.title COLLATE NOCASE ASC',
};

export interface SqlClause {
  sql: string;
  params: SqlValue[];
}

function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ');
}

// kullanıcı metni SQL'e hep parametre olarak gider
export function buildWhere(filter: BookmarkFilter): SqlClause {
  const conditions: string[] = [];
  const params: SqlValue[] = [];

  const archive = filter.archive ?? 'active';
  if (archive !== 'all') {
    conditions.push('b.is_archived = ?');
    params.push(archive === 'archived' ? 1 : 0);
  }

  if (filter.categories?.length) {
    conditions.push(`b.category IN (${placeholders(filter.categories.length)})`);
    params.push(...filter.categories);
  }

  if (filter.platforms?.length) {
    conditions.push(`b.platform IN (${placeholders(filter.platforms.length)})`);
    params.push(...filter.platforms);
  }

  if (filter.tags?.length) {
    const names = filter.tags.map(foldText);
    conditions.push(
      `EXISTS (SELECT 1 FROM bookmark_tags bt JOIN tags t ON t.id = bt.tag_id
               WHERE bt.bookmark_id = b.id AND t.name_normalized IN (${placeholders(names.length)}))`,
    );
    params.push(...names);
  }

  if (filter.review === 'unreviewed') {
    conditions.push('b.viewed_at IS NULL AND b.completed_at IS NULL');
  } else if (filter.review === 'reviewed') {
    conditions.push('(b.viewed_at IS NOT NULL OR b.completed_at IS NOT NULL)');
  }

  if (filter.completion === 'open') {
    conditions.push('b.completed_at IS NULL');
  } else if (filter.completion === 'completed') {
    conditions.push('b.completed_at IS NOT NULL');
  }

  const terms = foldText(filter.search ?? '')
    .split(' ')
    .filter(Boolean)
    .slice(0, MAX_SEARCH_TERMS);
  for (const term of terms) {
    conditions.push("b.search_text LIKE ? ESCAPE '\\'");
    params.push(`%${escapeLike(term)}%`);
  }

  return {
    sql: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

export function buildOrderBy(sort: BookmarkSort = 'newest', pinnedFirst = true): string {
  const keys = [pinnedFirst ? 'b.is_pinned DESC' : null, SORT_SQL[sort], 'b.id ASC'];
  return `ORDER BY ${keys.filter(Boolean).join(', ')}`;
}

// SQLite'ta limitsiz offset için LIMIT -1 lazım
export function buildPage(limit?: number, offset?: number): SqlClause {
  if (limit === undefined && offset === undefined) {
    return { sql: '', params: [] };
  }
  return {
    sql: 'LIMIT ? OFFSET ?',
    params: [
      limit === undefined ? -1 : Math.max(0, Math.trunc(limit)),
      Math.max(0, Math.trunc(offset ?? 0)),
    ],
  };
}
