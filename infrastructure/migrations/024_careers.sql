BEGIN;

-- Requests for a higher title in a profession. The employer is the game for now; `decided_by` names the player who answers one day.
CREATE TABLE profession_promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  employment_id uuid NOT NULL REFERENCES profession_employments(id) ON DELETE CASCADE,
  profession text NOT NULL,
  to_rank smallint NOT NULL CHECK (to_rank > 0),
  mode text NOT NULL CHECK (mode IN ('auto','employer','owner')),
  status text NOT NULL CHECK (status IN ('pending','approved','refused','withdrawn')),
  performance smallint NOT NULL DEFAULT 0,
  rating numeric(2,1) NOT NULL DEFAULT 0,
  answer_day double precision,               -- game day on which the employer answers
  reason text,
  decided_by uuid REFERENCES characters(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  decided_at timestamptz,
  CHECK ((status = 'pending') = (decided_at IS NULL))
);
CREATE UNIQUE INDEX profession_promotions_one_open ON profession_promotions(character_id) WHERE status = 'pending';
CREATE INDEX profession_promotions_history ON profession_promotions(character_id,created_at DESC);

-- Companies of players: the title ladder, marks from the owner, and requests the owner answers.
ALTER TABLE companies ADD COLUMN auto_promotions boolean NOT NULL DEFAULT true;
ALTER TABLE company_shifts ADD COLUMN mistakes smallint NOT NULL DEFAULT 0 CHECK (mistakes >= 0);
ALTER TABLE company_staff ADD COLUMN rank smallint NOT NULL DEFAULT 0 CHECK (rank BETWEEN 0 AND 8);
-- Titles people already had by experience stay theirs: 30 and 80 XP at ten XP a shift; the specialist title follows by itself after the next shift.
UPDATE company_staff s SET rank=CASE WHEN done.n>=8 THEN 2 WHEN done.n>=3 THEN 1 ELSE 0 END
FROM (SELECT staff.character_id,count(*) AS n FROM company_staff staff JOIN company_shifts shift ON shift.staff_id=staff.id WHERE shift.payroll_id IS NOT NULL GROUP BY staff.character_id) done
WHERE s.character_id=done.character_id;
CREATE TABLE staff_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES company_staff(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES characters(id),
  day bigint NOT NULL,
  score smallint NOT NULL CHECK (score BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (staff_id,day)
);
CREATE TABLE company_promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES company_staff(id) ON DELETE CASCADE,
  to_rank smallint NOT NULL CHECK (to_rank BETWEEN 1 AND 8),
  automatic boolean NOT NULL DEFAULT false,
  status text NOT NULL CHECK (status IN ('pending','approved','refused','withdrawn')),
  day bigint NOT NULL,
  wage_minor integer CHECK (wage_minor > 0),
  decided_by uuid REFERENCES characters(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  decided_at timestamptz,
  CHECK ((status = 'pending') = (decided_at IS NULL))
);
CREATE UNIQUE INDEX company_promotions_one_open ON company_promotions(staff_id) WHERE status = 'pending';

COMMIT;
