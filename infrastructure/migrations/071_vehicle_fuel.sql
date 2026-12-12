-- §32: a personal vehicle has a tank (or battery), kept as the metres it can still go. NULL means full.
ALTER TABLE owned_vehicles ADD COLUMN IF NOT EXISTS fuel_m integer CHECK (fuel_m >= 0);
DO $$
DECLARE previous_check text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO previous_check FROM pg_constraint
    WHERE conrelid='ledger_transfers'::regclass AND conname='ledger_transfers_reason_check';
  IF previous_check LIKE '%vehicle_fuel%' THEN RETURN; END IF;
  EXECUTE 'ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check';
  EXECUTE 'ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (('
    || substr(previous_check,7) || ') OR reason = ''vehicle_fuel'')';
END $$;
