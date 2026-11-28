export interface Migration {
  version: number;
  sql: string;
}

// Eski migration'ı değiştirme, yeni sürüm ekle. Zamanlar ms, boolean'lar 0/1.
// category/platform'da CHECK yok, yeni değer eklemek kolay olsun.
export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE bookmarks (
        id                       TEXT PRIMARY KEY NOT NULL,
        url                      TEXT NOT NULL,
        normalized_url           TEXT NOT NULL UNIQUE,
        platform                 TEXT NOT NULL,
        category                 TEXT NOT NULL,
        category_source          TEXT NOT NULL DEFAULT 'auto'
                                   CHECK (category_source IN ('auto', 'manual')),
        title                    TEXT NOT NULL,
        is_title_custom          INTEGER NOT NULL DEFAULT 0 CHECK (is_title_custom IN (0, 1)),
        description              TEXT NOT NULL DEFAULT '',
        shared_text              TEXT,
        notes                    TEXT NOT NULL DEFAULT '',
        image_url                TEXT,
        author                   TEXT,
        site_name                TEXT,
        details_json             TEXT NOT NULL DEFAULT '{}',
        metadata_status          TEXT NOT NULL DEFAULT 'pending_sync'
                                   CHECK (metadata_status IN ('pending_sync', 'fetched', 'fallback')),
        metadata_attempts        INTEGER NOT NULL DEFAULT 0,
        metadata_last_attempt_at INTEGER,
        metadata_error           TEXT,
        metadata_fetched_at      INTEGER,
        is_pinned                INTEGER NOT NULL DEFAULT 0 CHECK (is_pinned IN (0, 1)),
        is_archived              INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
        viewed_at                INTEGER,
        completed_at             INTEGER,
        created_at               INTEGER NOT NULL,
        updated_at               INTEGER NOT NULL,
        search_text              TEXT NOT NULL DEFAULT ''
      );

      CREATE INDEX idx_bookmarks_feed ON bookmarks (is_archived, is_pinned DESC, created_at DESC);
      CREATE INDEX idx_bookmarks_category ON bookmarks (category, is_archived);
      CREATE INDEX idx_bookmarks_platform ON bookmarks (platform, is_archived);
      CREATE INDEX idx_bookmarks_inbox ON bookmarks (created_at)
        WHERE viewed_at IS NULL AND completed_at IS NULL AND is_archived = 0;
      CREATE INDEX idx_bookmarks_pending ON bookmarks (created_at)
        WHERE metadata_status = 'pending_sync';

      CREATE TABLE ingredients (
        id          TEXT PRIMARY KEY NOT NULL,
        bookmark_id TEXT NOT NULL REFERENCES bookmarks (id) ON DELETE CASCADE,
        text        TEXT NOT NULL,
        name        TEXT NOT NULL,
        quantity    REAL,
        unit        TEXT,
        is_checked  INTEGER NOT NULL DEFAULT 0 CHECK (is_checked IN (0, 1)),
        source      TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('auto', 'manual')),
        position    INTEGER NOT NULL,
        created_at  INTEGER NOT NULL
      );

      CREATE INDEX idx_ingredients_bookmark ON ingredients (bookmark_id, position);

      CREATE TABLE tags (
        id              TEXT PRIMARY KEY NOT NULL,
        name            TEXT NOT NULL,
        name_normalized TEXT NOT NULL UNIQUE
      );

      CREATE TABLE bookmark_tags (
        bookmark_id TEXT NOT NULL REFERENCES bookmarks (id) ON DELETE CASCADE,
        tag_id      TEXT NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
        PRIMARY KEY (bookmark_id, tag_id)
      );

      CREATE INDEX idx_bookmark_tags_tag ON bookmark_tags (tag_id);

      CREATE TABLE reminders (
        id              TEXT PRIMARY KEY NOT NULL,
        bookmark_id     TEXT NOT NULL REFERENCES bookmarks (id) ON DELETE CASCADE,
        notification_id TEXT NOT NULL,
        message         TEXT NOT NULL,
        scheduled_at    INTEGER NOT NULL,
        created_at      INTEGER NOT NULL
      );

      CREATE INDEX idx_reminders_bookmark ON reminders (bookmark_id);
      CREATE INDEX idx_reminders_schedule ON reminders (scheduled_at);

      CREATE TABLE settings (
        key   TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `,
  },
];
