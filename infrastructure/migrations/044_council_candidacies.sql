BEGIN;

CREATE TABLE municipal_council_nominations (
  character_id uuid PRIMARY KEY REFERENCES party_members(character_id) ON DELETE CASCADE,
  district_id text NOT NULL CHECK (district_id IN ('yayla','tepeli','merkez','kiyi'))
);

CREATE TABLE municipal_council_candidacies (
  election_at timestamptz NOT NULL,
  character_id uuid NOT NULL REFERENCES characters(id),
  district_id text NOT NULL CHECK (district_id IN ('yayla','tepeli','merkez','kiyi')),
  party_id uuid NOT NULL REFERENCES parties(id),
  accepted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (election_at,character_id)
);

COMMIT;
