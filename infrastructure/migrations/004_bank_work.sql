BEGIN;

ALTER TABLE life_state ADD COLUMN IF NOT EXISTS bank_balance_minor integer NOT NULL DEFAULT 0 CHECK (bank_balance_minor >= 0);
ALTER TABLE life_state ADD COLUMN IF NOT EXISTS work_ready_at timestamptz;

ALTER TABLE ledger_transfers DROP CONSTRAINT IF EXISTS ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check
    CHECK (reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work'));

ALTER TABLE life_actions DROP CONSTRAINT IF EXISTS life_actions_check;
ALTER TABLE life_actions DROP CONSTRAINT IF EXISTS life_actions_kind_check;
ALTER TABLE life_actions ADD COLUMN IF NOT EXISTS amount_minor integer;
ALTER TABLE life_actions ALTER COLUMN sku DROP NOT NULL;
ALTER TABLE life_actions ADD CONSTRAINT life_actions_kind_check
    CHECK (kind IN ('buy','consume','deposit','withdraw','start_work','finish_work'));
ALTER TABLE life_actions ADD CONSTRAINT life_actions_check CHECK (
    ((kind IN ('buy','consume')) = (sku IS NOT NULL))
    AND ((kind IN ('deposit','withdraw')) = (amount_minor IS NOT NULL))
    AND (amount_minor IS NULL OR amount_minor > 0)
    AND ((kind IN ('buy','deposit','withdraw','finish_work')) = (transfer_id IS NOT NULL))
);

COMMIT;
