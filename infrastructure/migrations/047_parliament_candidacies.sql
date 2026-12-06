BEGIN;

CREATE TABLE parliament_candidacies (
  election_at timestamptz NOT NULL,
  office_id text NOT NULL CHECK (office_id ~ '^deputy_[1-7]$'),
  character_id uuid NOT NULL REFERENCES characters(id),
  party_id uuid NOT NULL REFERENCES parties(id),
  accepted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (election_at,character_id),
  UNIQUE (election_at,office_id,party_id)
);

COMMIT;
