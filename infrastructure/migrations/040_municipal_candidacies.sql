BEGIN;

CREATE TABLE municipal_candidacies (
  election_at timestamptz NOT NULL,
  office_id text NOT NULL CHECK (office_id IN ('mayor_yayla','mayor_tepeli','mayor_merkez','mayor_kiyi')),
  character_id uuid NOT NULL REFERENCES characters(id),
  party_id uuid NOT NULL REFERENCES parties(id),
  accepted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (election_at,character_id),
  UNIQUE (election_at,office_id,party_id)
);

COMMIT;
