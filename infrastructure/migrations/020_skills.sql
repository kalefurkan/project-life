BEGIN;

CREATE TABLE character_skills (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  skill text NOT NULL,
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  PRIMARY KEY (character_id,skill)
);
-- Sources that could be repeated for free are counted per game day.
CREATE TABLE skill_source_days (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  source text NOT NULL,
  day bigint NOT NULL,
  used integer NOT NULL DEFAULT 1 CHECK (used > 0),
  PRIMARY KEY (character_id,source,day)
);
CREATE TABLE study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  skill text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ready_at timestamptz NOT NULL,
  ended_at timestamptz,
  completed boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX study_sessions_one_open ON study_sessions(character_id) WHERE ended_at IS NULL;
CREATE TABLE character_careers (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  trade text NOT NULL CHECK (trade IN ('market','barber','office','courier','construction')),
  rank smallint NOT NULL DEFAULT 0 CHECK (rank BETWEEN 0 AND 2),
  tasks integer NOT NULL DEFAULT 0 CHECK (tasks >= 0),
  tried_at integer,
  last_result text CHECK (last_result IN ('promoted','refused')),
  PRIMARY KEY (character_id,trade)
);

-- Work done before this migration counts: the trade's own experience becomes its skills, and reached titles stay.
INSERT INTO character_skills(character_id,skill,xp)
SELECT character_id,skill,sum(xp)::int FROM life_state CROSS JOIN LATERAL (VALUES
  ('trade',market_xp),('communication',market_xp*3/5),('finance',market_xp*2/5),
  ('handcraft',barber_xp),('creativity',barber_xp*3/5),('persuasion',barber_xp*2/5),
  ('computer',office_xp),('problem',office_xp*3/5),('intelligence',office_xp*2/5),
  ('driving',courier_xp),('stamina',courier_xp*2/3),
  ('building',construction_xp),('strength',construction_xp*3/5),('stamina',construction_xp*2/5)) AS gains(skill,xp)
WHERE xp>0 GROUP BY character_id,skill;
INSERT INTO character_careers(character_id,trade,rank)
SELECT character_id,trade,rank FROM life_state CROSS JOIN LATERAL (VALUES
  ('market',CASE WHEN market_xp>=60 THEN 2 WHEN market_xp>=20 THEN 1 ELSE 0 END),
  ('office',CASE WHEN office_xp>=48 THEN 2 WHEN office_xp>=12 THEN 1 ELSE 0 END)) AS titles(trade,rank)
WHERE rank>0;

COMMIT;
