BEGIN;

-- Authoritative character position. Clients only report where they believe they are.
CREATE TABLE IF NOT EXISTS character_positions (
    character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
    zone text NOT NULL DEFAULT 'district' CHECK (zone IN ('district','market','barber','office')),
    x double precision NOT NULL,
    z double precision NOT NULL,
    sequence bigint NOT NULL DEFAULT 0 CHECK (sequence >= 0),
    budget double precision NOT NULL DEFAULT 4 CHECK (budget >= 0),
    moved_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

COMMIT;
