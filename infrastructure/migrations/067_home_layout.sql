-- §31: where each piece stands in a home (null: not placed yet, the game finds it a spot) and the chosen wall and floor.
ALTER TABLE property_furniture ADD COLUMN IF NOT EXISTS x real, ADD COLUMN IF NOT EXISTS z real,
  ADD COLUMN IF NOT EXISTS rot smallint CHECK (rot BETWEEN 0 AND 3);
ALTER TABLE properties ADD COLUMN IF NOT EXISTS wall_finish smallint NOT NULL DEFAULT 0 CHECK (wall_finish BETWEEN 0 AND 20),
  ADD COLUMN IF NOT EXISTS floor_finish smallint NOT NULL DEFAULT 0 CHECK (floor_finish BETWEEN 0 AND 20);
