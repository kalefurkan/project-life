BEGIN;

-- Work rooms are data in the world package; every zone that starts with w_ is one.
ALTER TABLE character_positions DROP CONSTRAINT character_positions_zone_check;
ALTER TABLE character_positions ADD CONSTRAINT character_positions_zone_check CHECK (
  zone IN ('district','market','barber','office','lodging','ihlamur','school','university','police','jobs') OR zone ~ '^w_[a-z]+$');

CREATE TABLE profession_progress (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  profession text NOT NULL,
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  tasks integer NOT NULL DEFAULT 0 CHECK (tasks >= 0),
  rank smallint NOT NULL DEFAULT 0 CHECK (rank >= 0),
  PRIMARY KEY (character_id,profession)
);
CREATE TABLE profession_employments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  profession text NOT NULL,
  hired_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ended_at timestamptz
);
CREATE UNIQUE INDEX profession_employments_one_open ON profession_employments(character_id) WHERE ended_at IS NULL;
CREATE TABLE profession_duties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  profession text NOT NULL,
  task smallint NOT NULL,
  step smallint NOT NULL DEFAULT 0,
  day bigint NOT NULL,
  ready_at timestamptz NOT NULL,                  -- the earliest moment the current step may end
  completed_at timestamptz,
  cancelled_at timestamptz,
  transfer_id uuid UNIQUE REFERENCES ledger_transfers(id),
  xp_awarded integer NOT NULL DEFAULT 0,
  CHECK ((completed_at IS NULL) = (transfer_id IS NULL))
);
CREATE UNIQUE INDEX profession_duties_one_open ON profession_duties(character_id) WHERE completed_at IS NULL AND cancelled_at IS NULL;
CREATE INDEX profession_duties_by_day ON profession_duties(character_id,day) WHERE completed_at IS NOT NULL;

ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (
  reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery','barber_service',
             'construction_work','office_work','company_capital','company_funding','company_withdrawal','payroll',
             'company_production','company_sale','starter_quest','apprenticeship','pension','tuition','profession_work')
);

COMMIT;
