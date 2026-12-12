-- §32: personal vehicles. Bought at a car park's gallery, kept in the garage, sold back to the city second-hand.
CREATE SEQUENCE IF NOT EXISTS vehicle_plates;
CREATE TABLE IF NOT EXISTS owned_vehicles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    model text NOT NULL,
    plate text NOT NULL UNIQUE,
    price_minor bigint NOT NULL CHECK (price_minor > 0),
    bought_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    sold_at timestamptz
);
CREATE INDEX IF NOT EXISTS owned_vehicles_owner ON owned_vehicles(character_id) WHERE sold_at IS NULL;
ALTER TABLE bank_loans ADD COLUMN IF NOT EXISTS vehicle_id uuid REFERENCES owned_vehicles(id) ON DELETE SET NULL;
DO $$
DECLARE previous_check text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO previous_check FROM pg_constraint
    WHERE conrelid='ledger_transfers'::regclass AND conname='ledger_transfers_reason_check';
  IF previous_check LIKE '%vehicle_purchase%' THEN RETURN; END IF;
  EXECUTE 'ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check';
  EXECUTE 'ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (('
    || substr(previous_check,7) || ') OR reason IN (''vehicle_purchase'',''vehicle_resale''))';
END $$;
