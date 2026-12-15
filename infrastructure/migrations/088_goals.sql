BEGIN;

-- §45: a claimed goal reward. One row per character, goal and period, so a reward is paid once.
CREATE TABLE IF NOT EXISTS character_goal_claims (
    character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    goal text NOT NULL,
    period text NOT NULL,
    transfer_id uuid NOT NULL UNIQUE REFERENCES ledger_transfers(id),
    claimed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (character_id, goal, period)
);

DO $$
DECLARE previous_check text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO previous_check FROM pg_constraint WHERE conname='ledger_transfers_reason_check';
  IF previous_check NOT LIKE '%goal_reward%' THEN
    ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
    EXECUTE 'ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK ((reason = ''goal_reward'') OR ' || substr(previous_check, 7) || ')';
  END IF;
END $$;

COMMIT;
