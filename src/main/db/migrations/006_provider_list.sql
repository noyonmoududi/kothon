ALTER TABLE providers ADD COLUMN kind TEXT NOT NULL DEFAULT 'custom';
ALTER TABLE providers ADD COLUMN name TEXT NOT NULL DEFAULT '';
ALTER TABLE providers ADD COLUMN enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE providers ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
ALTER TABLE providers ADD COLUMN model TEXT;
ALTER TABLE providers ADD COLUMN endpoint TEXT;

-- The built-in providers. A key saved before this migration is kept.
INSERT INTO providers (id, kind, name, position) VALUES
  ('gemini', 'gemini', 'Gemini', 0),
  ('deepgram', 'deepgram', 'Deepgram', 1),
  ('openai', 'openai', 'OpenAI', 2)
ON CONFLICT(id) DO UPDATE SET
  kind = excluded.kind, name = excluded.name, position = excluded.position;
