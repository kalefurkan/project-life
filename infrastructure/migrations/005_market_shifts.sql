BEGIN;

ALTER TABLE life_state ADD COLUMN IF NOT EXISTS market_xp integer NOT NULL DEFAULT 0 CHECK (market_xp >= 0);

CREATE TABLE IF NOT EXISTS market_shifts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id uuid NOT NULL REFERENCES characters(id),
    started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    ready_at timestamptz NOT NULL CHECK (ready_at >= started_at),
    stock text[] NOT NULL CHECK (cardinality(stock) > 0),
    placed integer NOT NULL DEFAULT 0 CHECK (placed BETWEEN 0 AND cardinality(stock)),
    completed_at timestamptz,
    xp_awarded integer NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
    transfer_id uuid UNIQUE REFERENCES ledger_transfers(id),
    CHECK (
        (completed_at IS NULL AND xp_awarded = 0 AND transfer_id IS NULL)
        OR (completed_at >= ready_at AND placed = cardinality(stock) AND xp_awarded > 0 AND transfer_id IS NOT NULL)
    )
);
CREATE UNIQUE INDEX IF NOT EXISTS market_shifts_active_idx ON market_shifts(character_id) WHERE completed_at IS NULL;
CREATE INDEX IF NOT EXISTS market_shifts_history_idx ON market_shifts(character_id, started_at DESC);

-- Preserve an in-progress timer from the earlier work system as an open shift.
INSERT INTO market_shifts(character_id,started_at,ready_at,stock)
SELECT character_id,work_ready_at-interval '6 seconds',work_ready_at,ARRAY['water','apple','sandwich']
FROM life_state WHERE work_ready_at IS NOT NULL
ON CONFLICT (character_id) WHERE completed_at IS NULL DO NOTHING;
UPDATE life_state SET work_ready_at=NULL WHERE work_ready_at IS NOT NULL;

ALTER TABLE life_actions ADD COLUMN IF NOT EXISTS shift_id uuid REFERENCES market_shifts(id);
ALTER TABLE life_actions ADD COLUMN IF NOT EXISTS shelf text;
ALTER TABLE life_actions DROP CONSTRAINT IF EXISTS life_actions_check;
ALTER TABLE life_actions DROP CONSTRAINT IF EXISTS life_actions_kind_check;
ALTER TABLE life_actions ADD CONSTRAINT life_actions_kind_check
    CHECK (kind IN ('buy','consume','deposit','withdraw','start_work','place_stock','finish_work'));
ALTER TABLE life_actions ADD CONSTRAINT life_actions_check CHECK (
    ((kind IN ('buy','consume','place_stock')) = (sku IS NOT NULL))
    AND ((kind IN ('deposit','withdraw')) = (amount_minor IS NOT NULL))
    AND (amount_minor IS NULL OR amount_minor > 0)
    AND ((kind = 'place_stock') = (shelf IS NOT NULL))
    AND (kind <> 'place_stock' OR shift_id IS NOT NULL)
    AND ((kind IN ('buy','deposit','withdraw','finish_work')) = (transfer_id IS NOT NULL))
);

COMMIT;
