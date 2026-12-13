-- §33: mutual friendship, one-way following and private messages between friends.
CREATE TABLE IF NOT EXISTS friendships (
    a uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    b uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    requested_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    accepted_at timestamptz,
    PRIMARY KEY (a, b),
    CHECK (a < b),
    CHECK (requested_by IN (a, b))
);
CREATE INDEX IF NOT EXISTS friendships_b ON friendships(b);
CREATE TABLE IF NOT EXISTS follows (
    follower_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    followed_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (follower_id, followed_id),
    CHECK (follower_id <> followed_id)
);
CREATE INDEX IF NOT EXISTS follows_followed ON follows(followed_id);
CREATE TABLE IF NOT EXISTS private_messages (
    id bigserial PRIMARY KEY,
    sender_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    recipient_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    body text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    read_at timestamptz,
    CHECK (sender_id <> recipient_id)
);
CREATE INDEX IF NOT EXISTS private_messages_pair ON private_messages(LEAST(sender_id,recipient_id), GREATEST(sender_id,recipient_id), id);
CREATE INDEX IF NOT EXISTS private_messages_unread ON private_messages(recipient_id) WHERE read_at IS NULL;
