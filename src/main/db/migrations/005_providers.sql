CREATE TABLE providers (
  id TEXT PRIMARY KEY,
  encrypted_key BLOB,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
