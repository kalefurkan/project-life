BEGIN;

-- Everybody has a home neighbourhood. The others open one by one and stay open.
ALTER TABLE characters ADD COLUMN home_hood TEXT NOT NULL DEFAULT 'district'
  CHECK (home_hood IN ('district','ihlamur') OR home_hood ~ '^n_[a-z]+$');
UPDATE characters c SET home_hood=p.origin FROM character_positions p WHERE p.character_id=c.id;
CREATE TABLE character_hoods (
  character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  hood TEXT NOT NULL CHECK (hood IN ('district','ihlamur') OR hood ~ '^n_[a-z]+$'),
  reason TEXT NOT NULL CHECK (reason IN ('home','visited','growth','work')),
  points INTEGER NOT NULL DEFAULT 0 CHECK (points>=0),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (character_id,hood)
);
INSERT INTO character_hoods(character_id,hood,reason) SELECT id,home_hood,'home' FROM characters;
-- Nobody loses a place they already knew before the locks came.
INSERT INTO character_hoods(character_id,hood,reason)
  SELECT character_id,zone,'visited' FROM character_visits WHERE zone IN ('district','ihlamur') OR zone ~ '^n_[a-z]+$'
  ON CONFLICT DO NOTHING;
-- Jobs in the streets are tied to the neighbourhood they were taken in.
ALTER TABLE courier_deliveries ADD COLUMN hood TEXT NOT NULL DEFAULT 'district'
  CHECK (hood IN ('district','ihlamur') OR hood ~ '^n_[a-z]+$');
ALTER TABLE construction_jobs ADD COLUMN hood TEXT NOT NULL DEFAULT 'district'
  CHECK (hood IN ('district','ihlamur') OR hood ~ '^n_[a-z]+$');

COMMIT;
