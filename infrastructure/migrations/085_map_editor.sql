-- §41: the map editor's layers: one draft per neighbourhood and every published version of it.
CREATE TABLE IF NOT EXISTS map_drafts (
    zone text PRIMARY KEY,
    layer jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS map_versions (
    zone text NOT NULL,
    version integer NOT NULL,
    layer jsonb NOT NULL,
    published_by uuid REFERENCES users(id) ON DELETE SET NULL,
    published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (zone, version)
);
CREATE INDEX IF NOT EXISTS map_versions_published_by_idx ON map_versions(published_by);
