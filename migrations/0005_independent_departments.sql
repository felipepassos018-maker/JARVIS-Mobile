-- Independent durable queues and heartbeats for the Revenue and Engineering departments.
-- Task content and results are encrypted by the Worker before persistence.
CREATE TABLE IF NOT EXISTS jarvis_department_tasks (
  id TEXT PRIMARY KEY,
  department_id TEXT NOT NULL CHECK (department_id IN ('revenue','engineering')),
  title TEXT NOT NULL,
  prompt TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','succeeded','failed','needs_approval')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0 AND attempts <= 3),
  idempotency_key TEXT NOT NULL UNIQUE,
  result TEXT,
  model TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT,
  lease_until TEXT
);
CREATE INDEX IF NOT EXISTS idx_jarvis_department_tasks_queue
  ON jarvis_department_tasks(department_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_jarvis_department_tasks_recent
  ON jarvis_department_tasks(department_id, created_at DESC);

CREATE TABLE IF NOT EXISTS jarvis_department_runtime (
  department_id TEXT PRIMARY KEY CHECK (department_id IN ('revenue','engineering')),
  last_tick_at TEXT,
  last_completed_at TEXT,
  last_status TEXT NOT NULL DEFAULT 'waiting-for-first-cycle',
  last_task_id TEXT,
  last_error TEXT
);
