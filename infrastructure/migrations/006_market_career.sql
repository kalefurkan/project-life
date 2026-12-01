BEGIN;

ALTER TABLE market_shifts ADD COLUMN IF NOT EXISTS task text NOT NULL DEFAULT 'shelf_stock';
ALTER TABLE market_shifts ADD COLUMN IF NOT EXISTS reference_prices integer[];
ALTER TABLE market_shifts DROP CONSTRAINT IF EXISTS market_shifts_task_check;
ALTER TABLE market_shifts ADD CONSTRAINT market_shifts_task_check CHECK (
    (task = 'shelf_stock' AND reference_prices IS NULL)
    OR (task = 'price_check' AND reference_prices IS NOT NULL
        AND cardinality(reference_prices) = cardinality(stock)
        AND array_position(reference_prices,NULL) IS NULL
        AND 0 < ALL(reference_prices))
);

ALTER TABLE life_actions ADD COLUMN IF NOT EXISTS task text;
ALTER TABLE life_actions ADD COLUMN IF NOT EXISTS price_minor integer;
UPDATE life_actions SET task='shelf_stock' WHERE kind='start_work' AND task IS NULL;
ALTER TABLE life_actions DROP CONSTRAINT IF EXISTS life_actions_check;
ALTER TABLE life_actions DROP CONSTRAINT IF EXISTS life_actions_kind_check;
ALTER TABLE life_actions ADD CONSTRAINT life_actions_kind_check
    CHECK (kind IN ('buy','consume','deposit','withdraw','start_work','place_stock','check_price','finish_work'));
ALTER TABLE life_actions ADD CONSTRAINT life_actions_check CHECK (
    ((kind IN ('buy','consume','place_stock','check_price')) = (sku IS NOT NULL))
    AND ((kind IN ('deposit','withdraw')) = (amount_minor IS NOT NULL))
    AND (amount_minor IS NULL OR amount_minor > 0)
    AND ((kind = 'place_stock') = (shelf IS NOT NULL))
    AND (kind NOT IN ('place_stock','check_price') OR shift_id IS NOT NULL)
    AND ((kind IN ('buy','deposit','withdraw','finish_work')) = (transfer_id IS NOT NULL))
    AND ((kind='start_work') = (task IS NOT NULL))
    AND (task IS NULL OR task IN ('shelf_stock','price_check'))
    AND ((kind='check_price') = (price_minor IS NOT NULL))
    AND (price_minor IS NULL OR price_minor > 0)
);

COMMIT;
