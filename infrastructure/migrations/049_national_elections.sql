BEGIN;
CREATE TABLE presidency_election_calendar (LIKE parliament_election_calendar INCLUDING ALL);
ALTER TABLE presidency_election_calendar ALTER COLUMN cycle_days SET DEFAULT 90;
INSERT INTO presidency_election_calendar(first_vote_at) VALUES(clock_timestamp()+interval '2160 hours');
CREATE TABLE presidency_candidacies (
 election_at timestamptz NOT NULL,office_id text NOT NULL CHECK(office_id='president'),
 character_id uuid NOT NULL REFERENCES characters(id),party_id uuid NOT NULL REFERENCES parties(id),
 accepted_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(election_at,character_id),
 UNIQUE(election_at,office_id,party_id)
);
CREATE TABLE parliament_vote_receipts (
 election_at timestamptz NOT NULL,user_id uuid NOT NULL REFERENCES users(id),PRIMARY KEY(election_at,user_id)
);
CREATE TABLE parliament_vote_totals (
 election_at timestamptz NOT NULL,candidate_id uuid NOT NULL,votes integer NOT NULL CHECK(votes>0),PRIMARY KEY(election_at,candidate_id),
 FOREIGN KEY(election_at,candidate_id) REFERENCES parliament_candidacies(election_at,character_id)
);
CREATE TABLE parliament_election_results (
 election_at timestamptz NOT NULL,office_id text NOT NULL,term_ends_at timestamptz NOT NULL,status text NOT NULL CHECK(status IN ('elected','tie','no_votes')),
 candidates jsonb NOT NULL,published_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(election_at,office_id)
);
CREATE TABLE presidency_vote_receipts (
 election_at timestamptz NOT NULL,user_id uuid NOT NULL REFERENCES users(id),PRIMARY KEY(election_at,user_id)
);
CREATE TABLE presidency_vote_totals (
 election_at timestamptz NOT NULL,candidate_id uuid NOT NULL,votes integer NOT NULL CHECK(votes>0),PRIMARY KEY(election_at,candidate_id),
 FOREIGN KEY(election_at,candidate_id) REFERENCES presidency_candidacies(election_at,character_id)
);
CREATE TABLE presidency_election_results (
 election_at timestamptz NOT NULL,office_id text NOT NULL,term_ends_at timestamptz NOT NULL,status text NOT NULL CHECK(status IN ('elected','tie','no_votes')),
 candidates jsonb NOT NULL,published_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(election_at,office_id)
);


CREATE TABLE presidency_campaign_events (
  election_at timestamptz NOT NULL,
  character_id uuid NOT NULL,
  topic text NOT NULL,
  published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (election_at,character_id,topic),
  FOREIGN KEY (election_at,character_id) REFERENCES presidency_candidacies(election_at,character_id) ON DELETE CASCADE
);


COMMIT;
