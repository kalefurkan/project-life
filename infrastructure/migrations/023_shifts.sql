BEGIN;

-- The contract: who employs whom is the row itself; pay, shift and leave are fixed when it is signed or renewed.
ALTER TABLE profession_employments
  ADD COLUMN salary_minor integer CHECK (salary_minor > 0),
  ADD COLUMN shift text,
  ADD COLUMN bonus_percent smallint NOT NULL DEFAULT 10 CHECK (bonus_percent BETWEEN 0 AND 100),
  ADD COLUMN leave_days smallint NOT NULL DEFAULT 2 CHECK (leave_days >= 0);

CREATE TABLE work_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  employment_id uuid NOT NULL REFERENCES profession_employments(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'work' CHECK (kind IN ('work','leave')),
  day bigint NOT NULL,
  year bigint NOT NULL,
  -- Game days. Work counts from mark_day on, but only as far as the attention window reaches.
  start_day double precision NOT NULL,
  end_day double precision NOT NULL CHECK (end_day >= start_day),
  mark_day double precision NOT NULL,
  worked_hours double precision NOT NULL DEFAULT 0 CHECK (worked_hours >= 0 AND worked_hours <= 24),
  duties smallint NOT NULL DEFAULT 0,
  failed smallint NOT NULL DEFAULT 0,
  flags smallint NOT NULL DEFAULT 0,
  pay_minor integer NOT NULL DEFAULT 0 CHECK (pay_minor >= 0),
  bonus_minor integer NOT NULL DEFAULT 0 CHECK (bonus_minor >= 0),
  transfer_id uuid UNIQUE REFERENCES ledger_transfers(id),
  ended_at timestamptz,
  end_reason text CHECK (end_reason IN ('done','left','review','leave')),
  UNIQUE (character_id,day)
);
CREATE UNIQUE INDEX work_shifts_one_open ON work_shifts(character_id) WHERE ended_at IS NULL;
CREATE INDEX work_shifts_contract ON work_shifts(employment_id,year);

-- Duties belong to a shift; the shift is what pays. Answers of a mini task stay on the server.
UPDATE profession_duties SET cancelled_at=clock_timestamp() WHERE completed_at IS NULL AND cancelled_at IS NULL;
ALTER TABLE profession_duties DROP CONSTRAINT profession_duties_check;
ALTER TABLE profession_duties
  ADD COLUMN shift_id uuid REFERENCES work_shifts(id) ON DELETE CASCADE,
  ADD COLUMN mini jsonb,
  ADD COLUMN mini_at timestamptz,
  ADD COLUMN tries smallint NOT NULL DEFAULT 0;

CREATE TABLE work_flags (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  shift_id uuid REFERENCES work_shifts(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('too_fast','too_regular','wrong_answers')),
  detail text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE mini_times (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  kind text NOT NULL,
  ms integer NOT NULL
);
CREATE INDEX mini_times_recent ON mini_times(character_id,id DESC);

ALTER TABLE users ADD COLUMN is_admin boolean NOT NULL DEFAULT false;
CREATE TABLE admin_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event text NOT NULL,
  detail jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (
  reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery','barber_service',
             'construction_work','office_work','company_capital','company_funding','company_withdrawal','payroll',
             'company_production','company_sale','starter_quest','apprenticeship','pension','tuition','profession_work','paid_leave')
);

COMMIT;
