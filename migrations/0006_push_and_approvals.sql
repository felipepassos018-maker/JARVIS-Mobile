-- Owner-only approvals and Web Push subscriptions.
-- VAPID private key, subscriptions and approval payloads are encrypted by the Worker.
CREATE TABLE IF NOT EXISTS jarvis_push_config (
  id TEXT PRIMARY KEY CHECK (id = 'vapid'),
  public_key TEXT NOT NULL,
  private_key TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS jarvis_push_subscriptions (
  id TEXT PRIMARY KEY,
  endpoint_hash TEXT NOT NULL UNIQUE,
  subscription TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_used_at TEXT,
  last_error TEXT
);
CREATE INDEX IF NOT EXISTS idx_jarvis_push_subscriptions_updated
  ON jarvis_push_subscriptions(updated_at DESC);

CREATE TABLE IF NOT EXISTS jarvis_approvals (
  id TEXT PRIMARY KEY,
  department_id TEXT NOT NULL CHECK (department_id IN ('revenue','engineering')),
  task_id TEXT NOT NULL UNIQUE,
  payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','expired')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  decided_at TEXT,
  decision_note TEXT
);
CREATE INDEX IF NOT EXISTS idx_jarvis_approvals_status_created
  ON jarvis_approvals(status, created_at DESC);
