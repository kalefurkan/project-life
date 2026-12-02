BEGIN;

ALTER TABLE company_staff ADD COLUMN department text NOT NULL DEFAULT 'general'
  CHECK (department IN ('general','operations','hr'));
ALTER TABLE company_staff ADD COLUMN role text NOT NULL DEFAULT 'member'
  CHECK (role IN ('member','lead'));
ALTER TABLE company_staff ADD CONSTRAINT company_staff_general_member
  CHECK (department <> 'general' OR role = 'member');

COMMIT;
