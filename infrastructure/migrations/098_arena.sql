-- V2.1 PvP test arena: voluntary duels between adults in a match of their own. Nobody loses money: the winner's reward comes from the treasury,
-- the loser only has a short recovery time and no reward.
BEGIN;
CREATE TABLE IF NOT EXISTS arena_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  a_id uuid NOT NULL REFERENCES characters(id),
  b_id uuid REFERENCES characters(id),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','active','done','cancelled')),
  a_hp smallint NOT NULL DEFAULT 100,
  b_hp smallint NOT NULL DEFAULT 100,
  a_last timestamptz,
  b_last timestamptz,
  winner_id uuid REFERENCES characters(id),
  reward_transfer uuid,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  done_at timestamptz,
  CHECK (b_id IS NULL OR a_id<>b_id)
);
CREATE INDEX IF NOT EXISTS arena_matches_open ON arena_matches(status) WHERE status IN ('waiting','active');
CREATE TABLE IF NOT EXISTS arena_recovery (
  character_id uuid PRIMARY KEY REFERENCES characters(id),
  until timestamptz NOT NULL
);
DO $$
DECLARE previous_check text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO previous_check FROM pg_constraint WHERE conname='ledger_transfers_reason_check';
  IF previous_check NOT LIKE '%arena_reward%' THEN
    ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
    EXECUTE 'ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK ((reason IN (''arena_reward'')) OR ' || substr(previous_check, 7) || ')';
  END IF;
END $$;
COMMIT;
