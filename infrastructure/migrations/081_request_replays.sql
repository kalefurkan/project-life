BEGIN;

-- §38: the answer to a write request, kept for a while so that sending it again does not do it again.
CREATE TABLE IF NOT EXISTS request_replays (
    owner text NOT NULL,
    request_id uuid NOT NULL,
    digest text NOT NULL,
    status integer,
    body text,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (owner, request_id)
);
CREATE INDEX IF NOT EXISTS request_replays_age ON request_replays(created_at);

COMMIT;
