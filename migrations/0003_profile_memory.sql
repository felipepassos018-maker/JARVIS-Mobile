-- Durable single-owner facts, preferences, and notes archive.
-- The existing bearer secret remains the only owner gate for this deployment.
CREATE TABLE IF NOT EXISTS jarvis_profile_memory (
  id TEXT PRIMARY KEY CHECK (id = 'owner'),
  facts_json TEXT NOT NULL DEFAULT '{}',
  notes_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);
