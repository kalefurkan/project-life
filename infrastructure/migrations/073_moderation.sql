-- §33: a player can block another, report one with the chat lines they received, and be silenced for a while.
CREATE TABLE IF NOT EXISTS character_blocks (
    blocker_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    blocked_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (blocker_id, blocked_id),
    CHECK (blocker_id <> blocked_id)
);
CREATE TABLE IF NOT EXISTS abuse_reports (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    target_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    reason text NOT NULL,
    evidence jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    reviewed_at timestamptz,
    outcome text CHECK (outcome IN ('dismissed','muted')),
    CHECK (reporter_id <> target_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS abuse_reports_open ON abuse_reports(reporter_id, target_id) WHERE reviewed_at IS NULL;
CREATE TABLE IF NOT EXISTS character_mutes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    until timestamptz NOT NULL,
    automatic boolean NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    lifted_at timestamptz
);
CREATE INDEX IF NOT EXISTS character_mutes_active ON character_mutes(character_id) WHERE lifted_at IS NULL;
