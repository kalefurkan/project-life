BEGIN;

CREATE TABLE parliament_election_calendar (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  first_vote_at timestamptz NOT NULL,
  cycle_days integer NOT NULL DEFAULT 60 CHECK (cycle_days BETWEEN 10 AND 365)
);

INSERT INTO parliament_election_calendar(first_vote_at)
VALUES (clock_timestamp() + interval '1440 hours');

COMMIT;
