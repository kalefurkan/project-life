-- §25: NPC incidents a police officer on duty answers, and lost property held at the station.
CREATE TABLE police_incidents (
  id text PRIMARY KEY,                       -- hood:slot:index, so one incident is claimed once
  kind text NOT NULL CHECK (kind IN ('fight','theft','lost')),
  hood text NOT NULL,
  spot text NOT NULL,
  officer_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  task jsonb NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  solved_at timestamptz,
  report text CHECK (report IS NULL OR char_length(report) BETWEEN 10 AND 280),
  xp_awarded integer,
  reviewed_by uuid REFERENCES characters(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review text CHECK (review IS NULL OR review IN ('approved','returned'))
);
CREATE UNIQUE INDEX police_incidents_one_open ON police_incidents(officer_id) WHERE solved_at IS NULL;
CREATE INDEX police_incidents_review ON police_incidents(solved_at) WHERE reviewed_at IS NULL;
CREATE TABLE police_lost_items (
  id bigserial PRIMARY KEY,
  incident_id text NOT NULL UNIQUE REFERENCES police_incidents(id) ON DELETE CASCADE,
  item text NOT NULL,
  owner text NOT NULL,
  found_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  returned_by uuid REFERENCES characters(id) ON DELETE SET NULL,
  returned_at timestamptz
);
