-- Durable mission orchestration. Mission records are CEO-owned; agent steps are subordinate work items.
CREATE TABLE IF NOT EXISTS jarvis_missions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  objective TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','active','blocked','completed','cancelled')),
  priority INTEGER NOT NULL DEFAULT 50 CHECK (priority BETWEEN 1 AND 100),
  idempotency_key TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL DEFAULT 'ceo' CHECK (created_by = 'ceo'),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_jarvis_missions_status_priority
  ON jarvis_missions(status, priority, created_at);

CREATE TABLE IF NOT EXISTS jarvis_mission_steps (
  id TEXT PRIMARY KEY,
  mission_id TEXT NOT NULL REFERENCES jarvis_missions(id) ON DELETE CASCADE,
  agent_id TEXT NOT NULL CHECK (agent_id IN (
    'revenue-acquisition','delivery-customer-success','market-intelligence',
    'product-engineering','experience-design','quality-security',
    'finance-administration','data-automation','operations-coordination'
  )),
  title TEXT NOT NULL,
  prompt TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','dispatched','succeeded','blocked','failed','cancelled')),
  dependency_ids_json TEXT NOT NULL DEFAULT '[]',
  task_id TEXT UNIQUE,
  result TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_jarvis_mission_steps_ready
  ON jarvis_mission_steps(mission_id, status, created_at);

CREATE TABLE IF NOT EXISTS jarvis_mission_events (
  id TEXT PRIMARY KEY,
  mission_id TEXT NOT NULL REFERENCES jarvis_missions(id) ON DELETE CASCADE,
  step_id TEXT,
  actor TEXT NOT NULL CHECK (actor IN ('ceo','jarvis','agent','system')),
  event_type TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_jarvis_mission_events_mission
  ON jarvis_mission_events(mission_id, created_at);
