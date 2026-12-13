-- §33: events players hold at the café, the restaurant or a park.
CREATE TABLE IF NOT EXISTS social_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    host_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    venue text NOT NULL CHECK (venue IN ('cafe','restaurant','park')),
    hood text NOT NULL,
    title text NOT NULL,
    adult boolean NOT NULL,
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    cancelled_at timestamptz
);
CREATE INDEX IF NOT EXISTS social_events_upcoming ON social_events(ends_at) WHERE cancelled_at IS NULL;
CREATE TABLE IF NOT EXISTS event_attendees (
    event_id uuid NOT NULL REFERENCES social_events(id) ON DELETE CASCADE,
    character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    present_at timestamptz,
    PRIMARY KEY (event_id, character_id)
);
