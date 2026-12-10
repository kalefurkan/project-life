-- §26: duties from the barracks board, assigned by a superior or taken freely, solved with a mini task.
CREATE TABLE military_tasks (
  id text PRIMARY KEY,
  kind text NOT NULL,
  soldier_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES characters(id) ON DELETE SET NULL,
  task jsonb NOT NULL,
  taken_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  done_at timestamptz,
  xp_awarded integer NOT NULL DEFAULT 0
);
CREATE INDEX military_tasks_soldier ON military_tasks(soldier_id,done_at);
CREATE UNIQUE INDEX military_tasks_one_open ON military_tasks(soldier_id) WHERE done_at IS NULL;
