-- V2 (kararlar 17, 29, 41): a character year lasts 14 real days, and ageing pauses once a player has been away for
-- 14 days. Ages already reached stay as they are: changing the rate re-anchors the calendar first.
BEGIN;

ALTER TABLE game_calendar ADD COLUMN IF NOT EXISTS pause_after_days double precision NOT NULL DEFAULT 14 CHECK (pause_after_days > 0);
-- The last moment the player really played (a session of a few minutes, not just a connection). Ageing is counted up to
-- pause_after_days after it; what comes later is given back when the player returns.
ALTER TABLE characters ADD COLUMN IF NOT EXISTS activity_at timestamptz NOT NULL DEFAULT now();

-- Game years the character has not lived because they were away longer than the pause limit. Nothing while the whole
-- calendar is paused (those years do not pass anyway).
CREATE OR REPLACE FUNCTION age_pause_years(active timestamptz) RETURNS double precision LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN c.paused OR active IS NULL THEN 0
    ELSE greatest(0,extract(epoch FROM now()-active)-c.pause_after_days*86400)/(c.days_per_year*c.real_minutes_per_day*60) END
  FROM game_calendar c
$$;
CREATE OR REPLACE FUNCTION character_age(start_age smallint, born double precision, active timestamptz) RETURNS integer LANGUAGE sql STABLE AS $$
  SELECT start_age + floor(greatest(0,game_years_now()-born-age_pause_years(active)))::int
$$;
-- The player proved they are playing: the years of the long absence are given back (born moves forward by exactly that
-- much, so the age stays where it was) and the clock of the absence starts again.
CREATE OR REPLACE FUNCTION touch_activity(who uuid) RETURNS void LANGUAGE sql AS $$
  UPDATE characters SET born_year=born_year+age_pause_years(activity_at),activity_at=now() WHERE id=who
$$;

-- 14 real days = 12 * 14 = 168 game days a year at 2 real hours a day.
SELECT set_game_calendar(real_minutes_per_day,168,paused) FROM game_calendar;

COMMIT;
