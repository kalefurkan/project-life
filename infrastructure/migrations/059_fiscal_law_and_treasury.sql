BEGIN;

CREATE TABLE fiscal_rate_changes (
  sequence bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  record_id uuid NOT NULL UNIQUE REFERENCES public_administration(id),
  scope text NOT NULL CHECK(scope IN ('national','yayla','tepeli','merkez','kiyi')),
  kind text NOT NULL CHECK(kind IN ('income','corporate','property','sales','vehicle','business_licence')),
  basis_points integer NOT NULL CHECK(basis_points>=0),
  effective_day bigint NOT NULL
);
CREATE INDEX fiscal_rate_lookup ON fiscal_rate_changes (scope,kind,effective_day DESC,sequence DESC);

ALTER TABLE properties ADD COLUMN tax_arrears_minor bigint NOT NULL DEFAULT 0 CHECK(tax_arrears_minor>=0 AND tax_arrears_minor<=arrears_minor);
ALTER TABLE companies ADD COLUMN corporate_tax_started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ADD COLUMN corporate_tax_day bigint,
  ADD COLUMN corporate_tax_due_minor bigint NOT NULL DEFAULT 0 CHECK(corporate_tax_due_minor>=0);

-- Preserve every reason accepted by the previous migration.
DO $$
DECLARE previous_check text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO STRICT previous_check FROM pg_constraint
    WHERE conrelid='ledger_transfers'::regclass AND conname='ledger_transfers_reason_check';
  EXECUTE 'ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check';
  EXECUTE 'ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (('
    || substr(previous_check,7) || ') OR reason IN (''corporate_tax'',''vehicle_tax''))';
END $$;

-- Old licence transfers went to the wage fund. Keep the history while routing new charges.
ALTER TABLE ledger_transfers ADD CONSTRAINT fiscal_treasury_destinations CHECK (
  (reason NOT IN ('income_tax','property_tax','vat','corporate_tax','vehicle_tax','company_licence') OR debit_account='treasury')
  AND (reason<>'tender_payment' OR
    (credit_account='treasury' AND debit_account NOT LIKE 'wallet:%' AND debit_account NOT LIKE 'bank:%'))
) NOT VALID;

ALTER TABLE municipal_project_proposals DROP CONSTRAINT municipal_project_proposals_kind_check;
ALTER TABLE municipal_project_proposals ADD CONSTRAINT municipal_project_proposals_kind_check
  CHECK (kind IN ('park','street_maintenance','public_space','road','hospital','school','police_station','military_facility'));

COMMIT;
