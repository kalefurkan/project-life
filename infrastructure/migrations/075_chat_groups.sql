-- §33: groups players set up themselves; company, party and job channels come from their own tables.
CREATE TABLE IF NOT EXISTS chat_groups (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    name text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS chat_group_members (
    group_id uuid NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
    character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    accepted_at timestamptz,
    PRIMARY KEY (group_id, character_id)
);
CREATE INDEX IF NOT EXISTS chat_group_members_character ON chat_group_members(character_id);
