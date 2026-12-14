BEGIN;

-- §36: membership runs until a moment; each confirmed store receipt extends it once.
CREATE TABLE IF NOT EXISTS premium_members (
    character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
    until_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS membership_purchases (
    character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    provider text NOT NULL CHECK (char_length(provider) BETWEEN 2 AND 20),
    receipt text NOT NULL CHECK (char_length(receipt) BETWEEN 4 AND 200),
    verified_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (provider, receipt)
);

DO $$ DECLARE previous_check text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO previous_check FROM pg_constraint WHERE conname='ledger_transfers_reason_check';
  IF previous_check NOT LIKE '%premium_spend%' THEN
    ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
    EXECUTE 'ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK ((reason = ''premium_spend'') OR ' || substr(previous_check, 7) || ')';
  END IF;
END $$;

COMMIT;
