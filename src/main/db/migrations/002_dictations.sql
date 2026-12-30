CREATE TABLE dictations (
  id INTEGER PRIMARY KEY,
  text TEXT NOT NULL,
  raw_text TEXT NOT NULL,
  lang TEXT,
  mode TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('hotkey', 'file', 'command')),
  file_name TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
