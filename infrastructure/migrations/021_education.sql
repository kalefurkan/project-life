BEGIN;

ALTER TABLE character_positions DROP CONSTRAINT character_positions_zone_check;
ALTER TABLE character_positions ADD CHECK (zone IN ('district','market','barber','office','lodging','ihlamur','school','university','police','jobs'));

CREATE TABLE course_enrolments (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  course text NOT NULL,
  transfer_id uuid UNIQUE REFERENCES ledger_transfers(id),
  enrolled_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  lessons integer NOT NULL DEFAULT 0 CHECK (lessons >= 0),
  failed boolean NOT NULL DEFAULT false,          -- a failed exam asks for one more lesson
  completed_at timestamptz,
  score smallint,
  PRIMARY KEY (character_id,course)
);
CREATE TABLE course_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  course text NOT NULL,
  day bigint NOT NULL,
  ready_at timestamptz NOT NULL,
  ended_at timestamptz,
  completed boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX course_lessons_one_open ON course_lessons(character_id) WHERE ended_at IS NULL;
CREATE INDEX course_lessons_by_day ON course_lessons(character_id,course,day) WHERE completed;
CREATE TABLE course_exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  course text NOT NULL,
  paper jsonb NOT NULL,                           -- question order and choice order; answers stay on the server
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  submitted_at timestamptz,
  score smallint
);
CREATE UNIQUE INDEX course_exams_one_open ON course_exams(character_id) WHERE submitted_at IS NULL;

ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (
  reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery','barber_service',
             'construction_work','office_work','company_capital','company_funding','company_withdrawal','payroll',
             'company_production','company_sale','starter_quest','apprenticeship','pension','tuition')
);

-- People who already do a job keep the right to it.
INSERT INTO character_certificates(character_id,certificate)
SELECT character_id,'driving_b' FROM life_state WHERE courier_xp>0
UNION SELECT character_id,'driving_b' FROM courier_deliveries
UNION SELECT character_id,'safety' FROM life_state WHERE construction_xp>0
UNION SELECT character_id,'safety' FROM construction_jobs
UNION SELECT character_id,'management' FROM company_staff WHERE role='director' AND ended_at IS NULL
ON CONFLICT DO NOTHING;

COMMIT;
