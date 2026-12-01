BEGIN;

ALTER TABLE life_state ADD COLUMN IF NOT EXISTS courier_xp integer NOT NULL DEFAULT 0 CHECK (courier_xp >= 0);

CREATE TABLE IF NOT EXISTS courier_deliveries (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id uuid NOT NULL REFERENCES characters(id),
    destination_id text NOT NULL,
    accepted_at timestamptz NOT NULL,
    ready_at timestamptz NOT NULL CHECK (ready_at >= accepted_at),
    delivered_at timestamptz,
    xp_awarded integer NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
    transfer_id uuid UNIQUE REFERENCES ledger_transfers(id),
    CHECK (
        (delivered_at IS NULL AND xp_awarded = 0 AND transfer_id IS NULL)
        OR (delivered_at >= ready_at AND xp_awarded > 0 AND transfer_id IS NOT NULL)
    )
);
CREATE UNIQUE INDEX IF NOT EXISTS courier_active_idx ON courier_deliveries(character_id) WHERE delivered_at IS NULL;
CREATE INDEX IF NOT EXISTS courier_history_idx ON courier_deliveries(character_id,delivered_at DESC) WHERE delivered_at IS NOT NULL;

ALTER TABLE ledger_transfers DROP CONSTRAINT IF EXISTS ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check
    CHECK (reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery'));

ALTER TABLE life_actions ADD COLUMN IF NOT EXISTS delivery_id uuid REFERENCES courier_deliveries(id);
ALTER TABLE life_actions ADD COLUMN IF NOT EXISTS destination_id text;
ALTER TABLE life_actions DROP CONSTRAINT IF EXISTS life_actions_kind_check;
ALTER TABLE life_actions DROP CONSTRAINT IF EXISTS life_actions_check;
ALTER TABLE life_actions ADD CONSTRAINT life_actions_kind_check CHECK (
    kind IN ('buy','consume','deposit','withdraw','start_work','place_stock','check_price','finish_work','accept_delivery','finish_delivery')
);
ALTER TABLE life_actions ADD CONSTRAINT life_actions_check CHECK (
    ((kind IN ('buy','consume','place_stock','check_price')) = (sku IS NOT NULL))
    AND ((kind IN ('deposit','withdraw')) = (amount_minor IS NOT NULL))
    AND (amount_minor IS NULL OR amount_minor > 0)
    AND ((kind = 'place_stock') = (shelf IS NOT NULL))
    AND (kind NOT IN ('place_stock','check_price') OR shift_id IS NOT NULL)
    AND ((kind IN ('buy','deposit','withdraw','finish_work','finish_delivery')) = (transfer_id IS NOT NULL))
    AND ((kind='start_work') = (task IS NOT NULL))
    AND (task IS NULL OR task IN ('shelf_stock','price_check'))
    AND ((kind='check_price') = (price_minor IS NOT NULL))
    AND (price_minor IS NULL OR price_minor > 0)
    AND ((kind='finish_delivery') = (delivery_id IS NOT NULL))
    AND ((kind='finish_delivery') = (destination_id IS NOT NULL))
);

COMMIT;
