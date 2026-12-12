-- §32: a personal vehicle is serviced by distance; this is what is left until the next one. NULL means just serviced.
ALTER TABLE owned_vehicles ADD COLUMN IF NOT EXISTS service_m integer CHECK (service_m >= 0);
DO $$
DECLARE previous_check text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO previous_check FROM pg_constraint
    WHERE conrelid='ledger_transfers'::regclass AND conname='ledger_transfers_reason_check';
  IF previous_check LIKE '%vehicle_service%' THEN RETURN; END IF;
  EXECUTE 'ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check';
  EXECUTE 'ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (('
    || substr(previous_check,7) || ') OR reason = ''vehicle_service'')';
END $$;
