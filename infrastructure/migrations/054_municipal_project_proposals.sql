BEGIN;

CREATE TABLE municipal_project_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  district_id text NOT NULL CHECK (district_id IN ('yayla','tepeli','merkez','kiyi')),
  hood text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('park','street_maintenance','public_space')),
  proposer_id uuid NOT NULL REFERENCES characters(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','reviewed','returned')),
  reviewed_by uuid REFERENCES characters(id),
  reviewed_at timestamptz,
  CHECK ((status='submitted' AND reviewed_by IS NULL AND reviewed_at IS NULL) OR
         (status<>'submitted' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);
CREATE UNIQUE INDEX municipal_projects_pending_kind
  ON municipal_project_proposals(district_id,hood,kind) WHERE status='submitted';
CREATE INDEX municipal_projects_recent
  ON municipal_project_proposals(created_at DESC);

COMMIT;
