BEGIN;

-- Participation and choices are stored independently. The tally has no per-ballot rows.
CREATE TABLE municipal_vote_receipts (
  election_at timestamptz NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id),
  PRIMARY KEY (election_at,user_id)
);

CREATE TABLE municipal_vote_totals (
  election_at timestamptz NOT NULL,
  candidate_id uuid NOT NULL,
  votes integer NOT NULL CHECK (votes > 0),
  PRIMARY KEY (election_at,candidate_id),
  FOREIGN KEY (election_at,candidate_id) REFERENCES municipal_candidacies(election_at,character_id)
);

COMMIT;
