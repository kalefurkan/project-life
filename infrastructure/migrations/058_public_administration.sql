BEGIN;

CREATE TABLE public_budget_limits (
  scope text PRIMARY KEY,
  ceiling_minor integer NOT NULL CHECK (ceiling_minor>=0)
);
INSERT INTO public_budget_limits VALUES
  ('national',100000000),('cinar',25000000),
  ('minister_interior',5000000),('minister_finance',5000000),('minister_economy',5000000),
  ('minister_justice',5000000),('minister_defence',5000000),('minister_education',5000000);

CREATE TABLE public_administration (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action text NOT NULL,
  scope text NOT NULL,
  target text NOT NULL DEFAULT '',
  title text NOT NULL,
  detail text NOT NULL,
  value integer NOT NULL DEFAULT 0,
  author_id uuid NOT NULL REFERENCES characters(id),
  office_id text NOT NULL,
  status text NOT NULL CHECK (status IN ('open','approved','rejected','assigned','completed','expired')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz,
  resolved_at timestamptz,
  resolved_by uuid REFERENCES characters(id),
  outcome text
);
CREATE INDEX public_administration_inbox ON public_administration(status,scope,created_at DESC);

CREATE TABLE public_administration_votes (
  record_id uuid NOT NULL REFERENCES public_administration(id),
  office_id text NOT NULL,
  character_id uuid NOT NULL REFERENCES characters(id),
  approve boolean NOT NULL,
  PRIMARY KEY(record_id,office_id),
  UNIQUE(record_id,character_id)
);

CREATE TABLE public_budget_comments (
  record_id uuid NOT NULL REFERENCES public_administration(id),
  character_id uuid NOT NULL REFERENCES characters(id),
  comment text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(record_id,character_id)
);

CREATE TABLE municipal_vacancies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  district_id text NOT NULL REFERENCES municipal_budgets(district_id),
  role text NOT NULL CHECK (role IN ('parks','roads','public_space')),
  shifts integer NOT NULL CHECK (shifts BETWEEN 1 AND 20),
  paid_shifts integer NOT NULL DEFAULT 0 CHECK (paid_shifts BETWEEN 0 AND shifts),
  created_by uuid NOT NULL REFERENCES characters(id),
  hired_id uuid REFERENCES characters(id),
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open','active','completed','cancelled')),
  active_day bigint,
  ready_at timestamptz,
  last_paid_day bigint,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((active_day IS NULL)=(ready_at IS NULL))
);
CREATE UNIQUE INDEX municipal_one_live_role ON municipal_vacancies(district_id,role) WHERE state IN ('open','active');
CREATE UNIQUE INDEX municipal_one_job ON municipal_vacancies(hired_id) WHERE state='active';

CREATE TABLE municipal_applications (
  vacancy_id uuid NOT NULL REFERENCES municipal_vacancies(id),
  character_id uuid NOT NULL REFERENCES characters(id),
  applied_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(vacancy_id,character_id)
);

COMMIT;
