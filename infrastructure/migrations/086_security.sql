-- §42: where accounts were opened from, only as a keyed hash and only for 30 days.
CREATE TABLE IF NOT EXISTS server_secrets (
    name text PRIMARY KEY,
    value text NOT NULL
);
INSERT INTO server_secrets(name,value) VALUES ('origin_key',gen_random_uuid()::text||gen_random_uuid()::text) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS account_origins (
    user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    ip_hash text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS account_origins_ip_idx ON account_origins(ip_hash,created_at);
