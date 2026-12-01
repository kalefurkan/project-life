BEGIN;

ALTER TABLE life_state ADD COLUMN IF NOT EXISTS barber_xp integer NOT NULL DEFAULT 0 CHECK (barber_xp >= 0);

CREATE TABLE IF NOT EXISTS barber_services (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id uuid NOT NULL REFERENCES characters(id),
    style_id text NOT NULL,
    accepted_at timestamptz NOT NULL,
    ready_at timestamptz NOT NULL CHECK (ready_at >= accepted_at),
    style_selected boolean NOT NULL DEFAULT false,
    steps text[] NOT NULL CHECK (cardinality(steps)>0),
    completed_steps integer NOT NULL DEFAULT 0 CHECK (completed_steps BETWEEN 0 AND cardinality(steps)),
    completed_at timestamptz,
    xp_awarded integer NOT NULL DEFAULT 0 CHECK (xp_awarded>=0),
    transfer_id uuid UNIQUE REFERENCES ledger_transfers(id),
    CHECK (style_selected OR completed_steps=0),
    CHECK (
        (completed_at IS NULL AND xp_awarded=0 AND transfer_id IS NULL)
        OR (completed_at>=ready_at AND style_selected AND completed_steps=cardinality(steps)
            AND xp_awarded>0 AND transfer_id IS NOT NULL)
    )
);
CREATE UNIQUE INDEX IF NOT EXISTS barber_active_idx ON barber_services(character_id) WHERE completed_at IS NULL;
CREATE INDEX IF NOT EXISTS barber_history_idx ON barber_services(character_id,completed_at DESC) WHERE completed_at IS NOT NULL;

ALTER TABLE ledger_transfers DROP CONSTRAINT IF EXISTS ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (
    reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery','barber_service')
);

ALTER TABLE life_actions ADD COLUMN IF NOT EXISTS barber_service_id uuid REFERENCES barber_services(id);
ALTER TABLE life_actions ADD COLUMN IF NOT EXISTS barber_choice text;
ALTER TABLE life_actions DROP CONSTRAINT IF EXISTS life_actions_kind_check;
ALTER TABLE life_actions DROP CONSTRAINT IF EXISTS life_actions_check;
ALTER TABLE life_actions ADD CONSTRAINT life_actions_kind_check CHECK (
    kind IN ('buy','consume','deposit','withdraw','start_work','place_stock','check_price','finish_work',
    'accept_delivery','finish_delivery','accept_haircut','choose_haircut','cut_hair','finish_haircut')
);
ALTER TABLE life_actions ADD CONSTRAINT life_actions_check CHECK (
    ((kind IN ('buy','consume','place_stock','check_price')) = (sku IS NOT NULL))
    AND ((kind IN ('deposit','withdraw')) = (amount_minor IS NOT NULL))
    AND (amount_minor IS NULL OR amount_minor > 0)
    AND ((kind = 'place_stock') = (shelf IS NOT NULL))
    AND (kind NOT IN ('place_stock','check_price') OR shift_id IS NOT NULL)
    AND ((kind IN ('buy','deposit','withdraw','finish_work','finish_delivery','finish_haircut')) = (transfer_id IS NOT NULL))
    AND ((kind='start_work') = (task IS NOT NULL))
    AND (task IS NULL OR task IN ('shelf_stock','price_check'))
    AND ((kind='check_price') = (price_minor IS NOT NULL))
    AND (price_minor IS NULL OR price_minor > 0)
    AND ((kind='finish_delivery') = (delivery_id IS NOT NULL))
    AND ((kind='finish_delivery') = (destination_id IS NOT NULL))
    AND ((kind IN ('choose_haircut','cut_hair','finish_haircut')) = (barber_service_id IS NOT NULL))
    AND ((kind IN ('choose_haircut','cut_hair')) = (barber_choice IS NOT NULL))
);

COMMIT;
