BEGIN;

CREATE TABLE municipal_election_results (
  election_at timestamptz NOT NULL,
  office_id text NOT NULL CHECK (office_id IN ('mayor_yayla','mayor_tepeli','mayor_merkez','mayor_kiyi')),
  term_ends_at timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('elected','tie','no_votes')),
  winner_id uuid REFERENCES characters(id),
  candidates jsonb NOT NULL CHECK (jsonb_typeof(candidates)='array'),
  published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (election_at,office_id),
  CHECK ((status='elected') = (winner_id IS NOT NULL))
);

COMMIT;
