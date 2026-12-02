ALTER TABLE characters ADD COLUMN customization jsonb NOT NULL DEFAULT '{}'::jsonb;
