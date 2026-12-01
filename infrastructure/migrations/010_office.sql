ALTER TABLE life_state ADD COLUMN IF NOT EXISTS office_xp integer NOT NULL DEFAULT 0 CHECK (office_xp >= 0);

CREATE TABLE IF NOT EXISTS office_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  task text NOT NULL CHECK (task IN ('sort_mail','file_records')),
  documents text[] NOT NULL CHECK (cardinality(documents)=3),
  completed integer NOT NULL DEFAULT 0 CHECK (completed BETWEEN 0 AND 3),
  started_at timestamptz NOT NULL,
  ready_at timestamptz NOT NULL,
  completed_at timestamptz,
  xp_awarded integer,
  transfer_id uuid REFERENCES ledger_transfers(id),
  CHECK ((completed_at IS NULL) = (transfer_id IS NULL)),
  CHECK ((completed_at IS NULL) = (xp_awarded IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS office_one_open_shift ON office_shifts(character_id) WHERE completed_at IS NULL;
CREATE INDEX IF NOT EXISTS office_history ON office_shifts(character_id,completed_at DESC) WHERE completed_at IS NOT NULL;

ALTER TABLE life_actions DROP CONSTRAINT IF EXISTS life_actions_kind_check;
ALTER TABLE life_actions ADD CONSTRAINT life_actions_kind_check CHECK (kind IN (
  'buy','consume','deposit','withdraw','start_work','place_stock','check_price','finish_work',
  'accept_delivery','finish_delivery','accept_haircut','choose_haircut','cut_hair','finish_haircut',
  'start_construction','pick_material','place_material','start_office','process_document','finish_office'
));
ALTER TABLE life_actions ADD COLUMN IF NOT EXISTS office_shift_id uuid;
ALTER TABLE life_actions ADD COLUMN IF NOT EXISTS office_document text;
ALTER TABLE life_actions ADD COLUMN IF NOT EXISTS office_folder text;
ALTER TABLE life_actions ADD COLUMN IF NOT EXISTS office_task text;
ALTER TABLE life_actions ADD CONSTRAINT life_actions_office_task CHECK (
  ((kind='start_office') = (office_task IS NOT NULL)) AND
  (office_task IS NULL OR office_task IN ('sort_mail','file_records'))
);
ALTER TABLE life_actions ADD CONSTRAINT life_actions_office_fields CHECK (
  ((kind IN ('process_document','finish_office')) = (office_shift_id IS NOT NULL)) AND
  ((kind = 'process_document') = (office_document IS NOT NULL)) AND
  ((kind = 'process_document') = (office_folder IS NOT NULL))
);
ALTER TABLE life_actions DROP CONSTRAINT IF EXISTS life_actions_check;
ALTER TABLE life_actions ADD CONSTRAINT life_actions_check CHECK (
    ((kind IN ('buy','consume','place_stock','check_price')) = (sku IS NOT NULL))
    AND ((kind IN ('deposit','withdraw')) = (amount_minor IS NOT NULL))
    AND (amount_minor IS NULL OR amount_minor > 0)
    AND ((kind = 'place_stock') = (shelf IS NOT NULL))
    AND (kind NOT IN ('place_stock','check_price') OR shift_id IS NOT NULL)
    AND (kind='place_material' OR ((kind IN ('buy','deposit','withdraw','finish_work','finish_delivery','finish_haircut','finish_office')) = (transfer_id IS NOT NULL)))
    AND ((kind='start_work') = (task IS NOT NULL))
    AND (task IS NULL OR task IN ('shelf_stock','price_check'))
    AND ((kind='check_price') = (price_minor IS NOT NULL))
    AND (price_minor IS NULL OR price_minor > 0)
    AND ((kind='finish_delivery') = (delivery_id IS NOT NULL))
    AND ((kind='finish_delivery') = (destination_id IS NOT NULL))
    AND ((kind IN ('choose_haircut','cut_hair','finish_haircut')) = (barber_service_id IS NOT NULL))
    AND ((kind IN ('choose_haircut','cut_hair')) = (barber_choice IS NOT NULL))
    AND ((kind IN ('pick_material','place_material')) = (construction_id IS NOT NULL))
    AND ((kind IN ('pick_material','place_material')) = (construction_material IS NOT NULL))
    AND ((kind IN ('process_document','finish_office')) = (office_shift_id IS NOT NULL))
    AND ((kind='process_document') = (office_document IS NOT NULL))
    AND ((kind='process_document') = (office_folder IS NOT NULL))
);
ALTER TABLE ledger_transfers DROP CONSTRAINT IF EXISTS ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (
  reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery','barber_service','construction_work','office_work')
);
