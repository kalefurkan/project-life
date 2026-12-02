BEGIN;

ALTER TABLE life_state
  ADD COLUMN health smallint NOT NULL DEFAULT 90 CHECK (health BETWEEN 0 AND 100),
  ADD COLUMN hygiene smallint NOT NULL DEFAULT 80 CHECK (hygiene BETWEEN 0 AND 100),
  ADD COLUMN happiness smallint NOT NULL DEFAULT 70 CHECK (happiness BETWEEN 0 AND 100),
  ADD COLUMN social smallint NOT NULL DEFAULT 60 CHECK (social BETWEEN 0 AND 100),
  ADD COLUMN stress smallint NOT NULL DEFAULT 15 CHECK (stress BETWEEN 0 AND 100),
  ADD COLUMN motivation smallint NOT NULL DEFAULT 70 CHECK (motivation BETWEEN 0 AND 100),
  ADD COLUMN work_streak integer NOT NULL DEFAULT 0 CHECK (work_streak >= 0),
  ADD COLUMN last_worked_at timestamptz,
  ADD COLUMN last_chat_at timestamptz;

CREATE TABLE need_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('sleep','shower','sport','social','rest')),
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ready_at timestamptz NOT NULL,
  ended_at timestamptz,
  completed boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX need_activities_one_open ON need_activities(character_id) WHERE ended_at IS NULL;

COMMIT;
