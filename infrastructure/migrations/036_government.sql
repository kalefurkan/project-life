-- §20 state and government: who holds each office, and the decisions offices take together.
-- An office with no row (or no holder) is kept by an NPC deputy, which never proposes or approves anything.
CREATE TABLE IF NOT EXISTS government_offices (
  office_id text PRIMARY KEY,
  character_id uuid UNIQUE REFERENCES characters(id),
  appointed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  appointed_by uuid REFERENCES users(id)
);
-- A proposal within the bounds the server sets; it takes effect only when every approving office says yes.
CREATE TABLE IF NOT EXISTS government_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  power text NOT NULL,
  value numeric NOT NULL,
  proposer_office text NOT NULL,
  proposer_id uuid NOT NULL REFERENCES characters(id),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','passed','rejected','expired')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  decided_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS government_decisions_one_open ON government_decisions(power) WHERE status='open';
CREATE TABLE IF NOT EXISTS government_votes (
  decision_id uuid NOT NULL REFERENCES government_decisions(id),
  office_id text NOT NULL,
  character_id uuid NOT NULL REFERENCES characters(id),
  approve boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (decision_id, office_id)
);
