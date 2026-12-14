BEGIN;

-- §36: what a character bought with stars, and the facade chosen for a building they ordered.
CREATE TABLE IF NOT EXISTS premium_items (
    character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    item_id text NOT NULL CHECK (char_length(item_id) BETWEEN 2 AND 40),
    bought_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (character_id, item_id)
);
ALTER TABLE construction_projects ADD COLUMN IF NOT EXISTS design smallint NOT NULL DEFAULT 0 CHECK (design BETWEEN 0 AND 9);

INSERT INTO ledger_accounts(id) VALUES ('premium_store') ON CONFLICT DO NOTHING;

COMMIT;
