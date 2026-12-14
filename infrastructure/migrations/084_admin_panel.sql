-- §40: management roles, account suspension and erasure, live tunable numbers and a lasting audit trail.
BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_role text
    CHECK (admin_role IN ('super','game_master','moderator','economy','content','support'));
UPDATE users SET admin_role='super' WHERE is_admin AND admin_role IS NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at timestamptz,
    ADD COLUMN IF NOT EXISTS suspended_reason text,
    ADD COLUMN IF NOT EXISTS erased_at timestamptz;

-- The record of who did what outlives the account that did it.
ALTER TABLE admin_audit ADD COLUMN IF NOT EXISTS actor text;
UPDATE admin_audit a SET actor=u.email FROM users u WHERE u.id=a.user_id AND a.actor IS NULL;
ALTER TABLE admin_audit ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE admin_audit DROP CONSTRAINT IF EXISTS admin_audit_user_id_fkey;
ALTER TABLE admin_audit ADD CONSTRAINT admin_audit_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;
CREATE OR REPLACE FUNCTION admin_audit_actor() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.actor := coalesce(NEW.actor,(SELECT email FROM users WHERE id=NEW.user_id));
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS admin_audit_actor ON admin_audit;
CREATE TRIGGER admin_audit_actor BEFORE INSERT ON admin_audit FOR EACH ROW EXECUTE FUNCTION admin_audit_actor();

CREATE TABLE IF NOT EXISTS game_settings (
    key text PRIMARY KEY,
    value jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- A rate set from the panel has no parliamentary record behind it.
ALTER TABLE fiscal_rate_changes ALTER COLUMN record_id DROP NOT NULL;

INSERT INTO ledger_accounts(id) VALUES ('system:admin') ON CONFLICT DO NOTHING;
DO $$
DECLARE previous_check text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO previous_check FROM pg_constraint WHERE conname='ledger_transfers_reason_check';
  IF previous_check NOT LIKE '%admin_adjust%' THEN
    ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
    EXECUTE 'ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK ((reason = ''admin_adjust'') OR ' || substr(previous_check, 7) || ')';
  END IF;
END $$;

COMMIT;
