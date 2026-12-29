PRAGMA foreign_keys = ON;

-- Durable J.A.R.V.I.S. memory foundation.
-- Apply only after creating a Cloudflare D1 database and binding it to the Worker.
-- No appointment is active by default; CEO approval is mandatory.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_expiry ON sessions(user_id, expires_at);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Nova conversa',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_conversations_user_updated ON conversations(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant','system','tool')),
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  sequence_no INTEGER NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  UNIQUE(conversation_id, sequence_no)
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_sequence ON messages(conversation_id, sequence_no);
CREATE INDEX IF NOT EXISTS idx_messages_user_created ON messages(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  memory_type TEXT NOT NULL CHECK (memory_type IN ('fact','preference','goal','decision','summary','temporary','inference')),
  content TEXT NOT NULL,
  provenance_json TEXT NOT NULL DEFAULT '{}',
  confidence REAL CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  sensitivity TEXT NOT NULL DEFAULT 'normal' CHECK (sensitivity IN ('normal','sensitive','restricted')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','superseded','deleted')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  expires_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_memories_user_status_updated ON memories(user_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_memories_project ON memories(project_id, status);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','completed','archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_projects_user_status ON projects(user_id, status, updated_at DESC);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  conversation_id TEXT REFERENCES conversations(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('queued','running','needs_approval','succeeded','failed','verified')),
  assigned_role_id TEXT REFERENCES role_appointments(id) ON DELETE SET NULL,
  input_json TEXT NOT NULL DEFAULT '{}',
  output_json TEXT NOT NULL DEFAULT '{}',
  evidence_json TEXT NOT NULL DEFAULT '[]',
  approval_json TEXT NOT NULL DEFAULT '{}',
  idempotency_key TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(user_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_tasks_user_state_updated ON tasks(user_id, state, updated_at DESC);

CREATE TABLE IF NOT EXISTS role_appointments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  department TEXT NOT NULL,
  title TEXT NOT NULL,
  provider TEXT NOT NULL,
  model_or_tool TEXT NOT NULL,
  responsibilities_json TEXT NOT NULL DEFAULT '[]',
  permissions_json TEXT NOT NULL DEFAULT '[]',
  data_access_json TEXT NOT NULL DEFAULT '[]',
  cost_status TEXT NOT NULL CHECK (cost_status IN ('verified_free','local_open_source','unknown','paid_disabled')),
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','approved','active','suspended','revoked')),
  proposed_at TEXT NOT NULL,
  approved_at TEXT,
  approved_by TEXT,
  approval_scope TEXT,
  UNIQUE(user_id, department, title, provider, model_or_tool)
);
CREATE INDEX IF NOT EXISTS idx_role_appointments_user_status ON role_appointments(user_id, status);

-- Database-level guard: no appointment can become approved/active without
-- explicit CEO approval metadata tied to the owning user.
CREATE TRIGGER IF NOT EXISTS role_appointment_approval_guard_insert
BEFORE INSERT ON role_appointments
WHEN NEW.status IN ('approved','active')
 AND (NEW.approved_at IS NULL OR NEW.approved_by IS NULL OR NEW.approved_by != NEW.user_id OR NEW.approval_scope IS NULL OR length(trim(NEW.approval_scope)) = 0)
BEGIN
  SELECT RAISE(ABORT, 'CEO approval required before activating a role');
END;

CREATE TRIGGER IF NOT EXISTS role_appointment_approval_guard_update
BEFORE UPDATE OF status, approved_at, approved_by, approval_scope ON role_appointments
WHEN NEW.status IN ('approved','active')
 AND (NEW.approved_at IS NULL OR NEW.approved_by IS NULL OR NEW.approved_by != NEW.user_id OR NEW.approval_scope IS NULL OR length(trim(NEW.approval_scope)) = 0)
BEGIN
  SELECT RAISE(ABORT, 'CEO approval required before activating a role');
END;
