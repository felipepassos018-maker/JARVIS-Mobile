-- Durable, owner-only J.A.R.V.I.S. task queue for the five-minute scheduled runtime.
-- Task titles, prompts and results are encrypted by the Worker before storage.
CREATE TABLE IF NOT EXISTS jarvis_agent_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  prompt TEXT NOT NULL,
  task_class TEXT NOT NULL CHECK (task_class IN ('engineering','research','planning','writing','general')),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','succeeded','failed','needs_approval')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0 AND attempts <= 3),
  idempotency_key TEXT UNIQUE,
  result TEXT,
  model TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT,
  lease_until TEXT
);
CREATE INDEX IF NOT EXISTS idx_jarvis_agent_tasks_status_created ON jarvis_agent_tasks(status, created_at);
CREATE TABLE IF NOT EXISTS jarvis_agent_runtime (
  id TEXT PRIMARY KEY CHECK (id = 'singleton'),
  last_tick_at TEXT,
  last_completed_at TEXT,
  last_status TEXT NOT NULL DEFAULT 'waiting-for-first-cycle',
  last_task_id TEXT,
  last_error TEXT
);
