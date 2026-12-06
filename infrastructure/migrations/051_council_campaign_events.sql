BEGIN;

CREATE TABLE municipal_council_campaign_events (
  election_at timestamptz NOT NULL,
  character_id uuid NOT NULL,
  topic text NOT NULL,
  published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (election_at,character_id,topic),
  FOREIGN KEY (election_at,character_id) REFERENCES municipal_council_candidacies(election_at,character_id) ON DELETE CASCADE
);

COMMIT;
