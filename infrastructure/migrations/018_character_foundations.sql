BEGIN;

-- Game calendar. The anchor says which game day and year it was at a real moment; later values follow from the rate.
-- Changing the rate re-anchors first, so time that has already passed (and every character's age) never changes.
CREATE TABLE game_calendar (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  anchor_at timestamptz NOT NULL,
  anchor_days double precision NOT NULL,
  anchor_years double precision NOT NULL,
  real_minutes_per_day double precision NOT NULL CHECK (real_minutes_per_day > 0),
  days_per_year double precision NOT NULL CHECK (days_per_year > 0),
  paused boolean NOT NULL DEFAULT false
);
INSERT INTO game_calendar(anchor_at,anchor_days,anchor_years,real_minutes_per_day,days_per_year)
SELECT t,extract(epoch FROM t)/7200,extract(epoch FROM t)/86400,120,12 FROM (SELECT clock_timestamp() AS t) now;

CREATE FUNCTION game_days_now() RETURNS double precision LANGUAGE sql STABLE AS $$
  SELECT anchor_days + CASE WHEN paused THEN 0 ELSE extract(epoch FROM now()-anchor_at)/60/real_minutes_per_day END FROM game_calendar
$$;
CREATE FUNCTION game_years_now() RETURNS double precision LANGUAGE sql STABLE AS $$
  SELECT anchor_years + (game_days_now()-anchor_days)/days_per_year FROM game_calendar
$$;
CREATE FUNCTION set_game_calendar(minutes_per_day double precision, year_days double precision, pause boolean) RETURNS void LANGUAGE sql AS $$
  UPDATE game_calendar SET anchor_days=game_days_now(),anchor_years=game_years_now(),anchor_at=now(),
    real_minutes_per_day=minutes_per_day,days_per_year=year_days,paused=pause
$$;
CREATE FUNCTION character_age(start_age smallint, born double precision) RETURNS integer LANGUAGE sql STABLE AS $$
  SELECT start_age + floor(greatest(0,game_years_now()-born))::int
$$;

ALTER TABLE characters ADD COLUMN born_year double precision;
UPDATE characters SET born_year=game_years_now()-greatest(0,extract(epoch FROM now()-created_at))/86400;
ALTER TABLE characters ALTER COLUMN born_year SET DEFAULT game_years_now();
ALTER TABLE characters ALTER COLUMN born_year SET NOT NULL;
ALTER TABLE characters ADD COLUMN retired_at timestamptz;

CREATE TABLE character_education (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  level text NOT NULL,
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (character_id,level)
);
CREATE TABLE character_certificates (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  certificate text NOT NULL,
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (character_id,certificate)
);
CREATE TABLE character_wardrobe (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  acquired_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (character_id,item_id)
);
CREATE TABLE character_visits (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  zone text NOT NULL,
  visited_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (character_id,zone)
);
CREATE TABLE character_quests (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  quest_id text NOT NULL,
  transfer_id uuid NOT NULL UNIQUE REFERENCES ledger_transfers(id),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (character_id,quest_id)
);
CREATE TABLE apprenticeships (
  character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  trade text NOT NULL CHECK (trade IN ('market','barber','office')),
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz,
  transfer_id uuid UNIQUE REFERENCES ledger_transfers(id),
  CHECK ((completed_at IS NULL) = (transfer_id IS NULL))
);
CREATE TABLE pension_payments (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  day bigint NOT NULL,
  transfer_id uuid NOT NULL UNIQUE REFERENCES ledger_transfers(id),
  PRIMARY KEY (character_id,day)
);

-- Characters created before this migration receive the same starting conditions.
INSERT INTO character_education(character_id,level) SELECT id,'basic' FROM characters;
INSERT INTO character_wardrobe(character_id,item_id)
SELECT c.id,item FROM characters c CROSS JOIN LATERAL (VALUES (c.outfit),('plain'),('denim'),('sneakers')) AS items(item)
ON CONFLICT DO NOTHING;
INSERT INTO character_visits(character_id,zone)
SELECT character_id,zone FROM character_positions WHERE zone <> 'district';

ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (
  reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery','barber_service',
             'construction_work','office_work','company_capital','company_funding','company_withdrawal','payroll',
             'company_production','company_sale','starter_quest','apprenticeship','pension')
);
ALTER TABLE company_staff DROP CONSTRAINT company_staff_role_check;
ALTER TABLE company_staff ADD CONSTRAINT company_staff_role_check CHECK (role IN ('member','lead','director'));

COMMIT;
