BEGIN;

CREATE TABLE municipal_council_vote_receipts (
  election_at timestamptz NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id),
  PRIMARY KEY (election_at,user_id)
);

CREATE TABLE municipal_council_vote_totals (
  election_at timestamptz NOT NULL,
  candidate_id uuid NOT NULL,
  votes integer NOT NULL CHECK (votes > 0),
  PRIMARY KEY (election_at,candidate_id),
  FOREIGN KEY (election_at,candidate_id) REFERENCES municipal_council_candidacies(election_at,character_id)
);

CREATE TABLE municipal_council_results (
  election_at timestamptz NOT NULL,
  district_id text NOT NULL CHECK (district_id IN ('yayla','tepeli','merkez','kiyi')),
  term_ends_at timestamptz NOT NULL,
  candidates jsonb NOT NULL CHECK (jsonb_typeof(candidates)='array'),
  published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (election_at,district_id)
);

COMMIT;
