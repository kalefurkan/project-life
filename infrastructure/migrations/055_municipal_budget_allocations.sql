BEGIN;

CREATE TABLE municipal_budgets (
  district_id text PRIMARY KEY CHECK (district_id IN ('yayla','tepeli','merkez','kiyi')),
  ceiling_minor integer NOT NULL DEFAULT 2500000 CHECK (ceiling_minor>=0)
);

INSERT INTO municipal_budgets(district_id) VALUES ('yayla'),('tepeli'),('merkez'),('kiyi');

CREATE TABLE municipal_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id uuid NOT NULL REFERENCES municipal_project_proposals(id),
  amount_minor integer NOT NULL CHECK(amount_minor>0),
  proposer_id uuid NOT NULL REFERENCES characters(id),
  proposed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  decided_by uuid REFERENCES characters(id),
  decided_at timestamptz,
  CHECK ((status='pending' AND decided_by IS NULL AND decided_at IS NULL) OR
         (status<>'pending' AND decided_by IS NOT NULL AND decided_at IS NOT NULL))
);
CREATE UNIQUE INDEX municipal_allocations_one_open_or_approved
  ON municipal_allocations(proposal_id) WHERE status IN ('pending','approved');

COMMIT;
