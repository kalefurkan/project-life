BEGIN;

-- Preserve wages accrued under the old calendar contract through the cutover day.
-- Game days are 120 minutes, matching gameDayIndex at the time of this migration.
LOCK TABLE companies, company_staff, payroll_records IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO payroll_records(staff_id,company_id,character_id,day,amount_minor,status)
SELECT s.id,s.company_id,s.character_id,d.day,s.wage_minor,'unpaid'
FROM company_staff s
CROSS JOIN LATERAL generate_series(
  s.last_paid_day+1, floor(extract(epoch FROM transaction_timestamp())/7200)::bigint
) AS d(day)
WHERE s.ended_at IS NULL
ON CONFLICT (staff_id,day) DO NOTHING;

CREATE TABLE company_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES company_staff(id),
  day bigint NOT NULL,
  completed_steps smallint NOT NULL DEFAULT 0 CHECK (completed_steps BETWEEN 0 AND 3),
  ready_at timestamptz NOT NULL,
  payroll_id uuid UNIQUE REFERENCES payroll_records(id),
  UNIQUE(staff_id,day),
  CHECK ((completed_steps=3) = (payroll_id IS NOT NULL))
);
CREATE UNIQUE INDEX company_shifts_one_open ON company_shifts(staff_id) WHERE payroll_id IS NULL;

COMMIT;
