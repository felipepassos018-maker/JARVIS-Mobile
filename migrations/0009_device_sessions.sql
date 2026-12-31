CREATE TABLE IF NOT EXISTS jarvis_device_sessions (
  token_hash TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_used_at TEXT NOT NULL,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_jarvis_device_sessions_expiry
  ON jarvis_device_sessions (expires_at);
