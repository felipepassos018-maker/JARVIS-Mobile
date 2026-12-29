-- Single-owner conversation archive. Access is gated by the existing server-side JARVIS_ACCESS_KEY.
-- No client-supplied owner/user identifier is accepted; this deployment has one owner.
CREATE TABLE IF NOT EXISTS jarvis_conversations (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT 'Nova conversa',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS jarvis_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES jarvis_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content TEXT NOT NULL CHECK (length(content) <= 6000),
  created_at TEXT NOT NULL,
  sequence_no INTEGER NOT NULL,
  UNIQUE(conversation_id, sequence_no)
);
CREATE INDEX IF NOT EXISTS idx_jarvis_messages_conversation_sequence
  ON jarvis_messages(conversation_id, sequence_no);
