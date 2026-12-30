-- Add explicit logical specialist assignment while preserving the existing task_class CHECK constraint.
ALTER TABLE jarvis_agent_tasks
  ADD COLUMN agent_id TEXT NOT NULL DEFAULT 'operations-coordination'
  CHECK (agent_id IN (
    'revenue-acquisition','delivery-customer-success','market-intelligence',
    'product-engineering','experience-design','quality-security',
    'finance-administration','data-automation','operations-coordination'
  ));
CREATE INDEX IF NOT EXISTS idx_jarvis_agent_tasks_agent_status
  ON jarvis_agent_tasks(agent_id, status, created_at);
