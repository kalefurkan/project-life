-- V2.1 multiplayer co-op task: each UTC day one shared task; it is done only when at least two different characters have each done their share.
BEGIN;
CREATE TABLE IF NOT EXISTS coop_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day date NOT NULL UNIQUE,
  need_each smallint NOT NULL CHECK (need_each > 0),
  partners smallint NOT NULL CHECK (partners >= 2),
  reward_minor bigint NOT NULL CHECK (reward_minor > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS coop_progress (
  task_id uuid NOT NULL REFERENCES coop_tasks(id),
  character_id uuid NOT NULL REFERENCES characters(id),
  units smallint NOT NULL DEFAULT 0 CHECK (units >= 0),
  last_at timestamptz,
  claimed_transfer uuid,
  PRIMARY KEY (task_id, character_id)
);
DO $$
DECLARE previous_check text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO previous_check FROM pg_constraint WHERE conname='ledger_transfers_reason_check';
  IF previous_check NOT LIKE '%coop_reward%' THEN
    ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
    EXECUTE 'ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK ((reason IN (''coop_reward'')) OR ' || substr(previous_check, 7) || ')';
  END IF;
END $$;
COMMIT;
