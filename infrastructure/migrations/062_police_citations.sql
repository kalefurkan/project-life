-- §25: fines and short detentions, only for violations the server can prove, and harassment complaints as their evidence.
CREATE TABLE police_complaints (
  id bigserial PRIMARY KEY,
  victim_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  messages smallint NOT NULL CHECK (messages > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  used_at timestamptz,
  CHECK (victim_id <> target_id)
);
CREATE UNIQUE INDEX police_complaints_one_open ON police_complaints(victim_id,target_id) WHERE used_at IS NULL;
CREATE TABLE police_citations (
  id bigserial PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('business','disorder','trespass')),
  target_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  officer_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  evidence jsonb NOT NULL,
  fine_minor integer NOT NULL CHECK (fine_minor > 0),
  paid_minor integer NOT NULL DEFAULT 0 CHECK (paid_minor >= 0 AND paid_minor <= fine_minor),
  detained_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','appealed','upheld','cancelled')),
  appeal text CHECK (appeal IS NULL OR char_length(appeal) BETWEEN 10 AND 400),
  appealed_at timestamptz,
  decided_by uuid REFERENCES characters(id) ON DELETE SET NULL,
  decided_at timestamptz,
  decision text,
  CHECK (target_id <> officer_id)
);
CREATE INDEX police_citations_target ON police_citations(target_id,created_at DESC);
DO $$
DECLARE previous_check text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO STRICT previous_check FROM pg_constraint
    WHERE conrelid='ledger_transfers'::regclass AND conname='ledger_transfers_reason_check';
  EXECUTE 'ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check';
  EXECUTE 'ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (('
    || substr(previous_check,7) || ') OR reason IN (''police_fine'',''police_refund''))';
END $$;
