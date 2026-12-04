BEGIN;

-- Eight departments (§14) and the extra facts of a job advert.
ALTER TABLE company_staff DROP CONSTRAINT IF EXISTS company_staff_department_check;
ALTER TABLE company_staff ADD CONSTRAINT company_staff_department_check
  CHECK (department IN ('general','hr','finance','production','marketing','sales','logistics','operations','it'));
ALTER TABLE company_units DROP CONSTRAINT IF EXISTS company_units_area_check;
ALTER TABLE company_units ADD CONSTRAINT company_units_area_check
  CHECK (area IN ('general','hr','finance','production','marketing','sales','logistics','operations','it'));

ALTER TABLE job_listings
  ADD COLUMN hours text NOT NULL DEFAULT 'morning' CHECK (hours IN ('morning','evening','night','part')),
  ADD COLUMN site text,
  ADD COLUMN education text CHECK (education IS NULL OR char_length(education) BETWEEN 2 AND 40),
  ADD COLUMN skill text CHECK (skill IS NULL OR char_length(skill) BETWEEN 2 AND 20),
  ADD COLUMN skill_level smallint CHECK (skill_level IS NULL OR skill_level BETWEEN 2 AND 10),
  ADD COLUMN benefits text[] NOT NULL DEFAULT '{}' CHECK (cardinality(benefits) <= 5),
  ADD CONSTRAINT job_listings_skill_pair CHECK ((skill IS NULL) = (skill_level IS NULL));

COMMIT;
