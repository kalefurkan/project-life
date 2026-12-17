-- V2.1 section 14: the big upgrades of a building (levels 4 and 5) are projects the owner opens and anybody can pay into.
BEGIN;
CREATE TABLE IF NOT EXISTS property_upgrades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id text NOT NULL REFERENCES properties(id),
  target_level smallint NOT NULL CHECK (target_level BETWEEN 4 AND 5),
  required_minor bigint NOT NULL CHECK (required_minor > 0),
  funded_minor bigint NOT NULL DEFAULT 0 CHECK (funded_minor >= 0),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','done')),
  started_by uuid NOT NULL REFERENCES characters(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  done_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS property_upgrades_one_open ON property_upgrades(property_id) WHERE status='open';
CREATE TABLE IF NOT EXISTS property_upgrade_funds (
  id bigserial PRIMARY KEY,
  upgrade_id uuid NOT NULL REFERENCES property_upgrades(id),
  character_id uuid NOT NULL REFERENCES characters(id),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  funded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS property_upgrade_funds_upgrade ON property_upgrade_funds(upgrade_id);
DO $$
DECLARE c text;
BEGIN
  SELECT conname INTO c FROM pg_constraint WHERE conrelid='properties'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%development%';
  IF c IS NOT NULL THEN EXECUTE format('ALTER TABLE properties DROP CONSTRAINT %I',c); END IF;
  ALTER TABLE properties ADD CONSTRAINT properties_development_check CHECK (development BETWEEN 0 AND 5);
END $$;
COMMIT;
