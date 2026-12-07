BEGIN;

ALTER TABLE municipal_project_proposals DROP CONSTRAINT municipal_project_proposals_kind_check;
ALTER TABLE municipal_project_proposals ADD CONSTRAINT municipal_project_proposals_kind_check
  CHECK (kind IN ('park','street_maintenance','public_space','road','hospital','school','police_station','military_facility','new_park','new_road'));

-- The wage guarantee used to receive registration fees. New registrations go to the treasury.
ALTER TABLE ledger_transfers ADD CONSTRAINT company_registration_treasury
  CHECK (reason<>'company_fee' OR debit_account='treasury') NOT VALID;

COMMIT;
