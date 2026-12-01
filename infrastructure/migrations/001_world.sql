BEGIN;
CREATE TABLE IF NOT EXISTS world_zones (
    id text PRIMARY KEY,
    display_name text NOT NULL CHECK (length(display_name) > 0),
    parent_id text REFERENCES world_zones(id),
    revision integer NOT NULL DEFAULT 1 CHECK (revision > 0)
);
COMMIT;
