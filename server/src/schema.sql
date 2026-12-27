-- Tabel ruang kerja: percakapan, catatan, dan jatah. Akun dan audit ada di base/schema.sql.
-- AUTOINCREMENT dipakai supaya nomor yang sudah dihapus tidak pernah dipakai lagi.
CREATE TABLE IF NOT EXISTS chats (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  pinned     INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
) STRICT;

CREATE INDEX IF NOT EXISTS chats_user ON chats (user_id, updated_at);

CREATE TABLE IF NOT EXISTS messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id    INTEGER NOT NULL REFERENCES chats (id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content    TEXT NOT NULL,
  model      TEXT,
  status     TEXT NOT NULL CHECK (status IN ('running', 'done', 'stopped', 'failed')),
  sources    TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL
) STRICT;

CREATE INDEX IF NOT EXISTS messages_chat ON messages (chat_id, id);

CREATE TABLE IF NOT EXISTS notes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;

CREATE INDEX IF NOT EXISTS notes_user ON notes (user_id, updated_at);

-- Dipisah dari pesan, supaya menghapus percakapan tidak mengembalikan jatah.
CREATE TABLE IF NOT EXISTS usage (
  day       TEXT NOT NULL,
  user_id   INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  model     TEXT NOT NULL,
  questions INTEGER NOT NULL,
  credits   INTEGER NOT NULL,
  PRIMARY KEY (user_id, day, model)
) STRICT, WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS default_allowance (
  id    INTEGER PRIMARY KEY CHECK (id = 1),
  daily INTEGER NOT NULL
) STRICT;

INSERT OR IGNORE INTO default_allowance (id, daily) VALUES (1, 100);

-- Jatah khusus. Orang yang tidak ada di sini memakai jatah bawaan.
CREATE TABLE IF NOT EXISTS allowances (
  user_id INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  daily   INTEGER NOT NULL
) STRICT;
