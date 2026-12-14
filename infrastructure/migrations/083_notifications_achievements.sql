BEGIN;

-- §39: a kept notification list and the achievements a character has earned.
CREATE TABLE IF NOT EXISTS notifications (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('application','hired','rejected','friend_request','friend_accepted','citation','achievement')),
    subject text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    read_at timestamptz
);
CREATE INDEX IF NOT EXISTS notifications_character ON notifications(character_id, id DESC);

CREATE TABLE IF NOT EXISTS character_achievements (
    character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    achievement text NOT NULL,
    earned_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (character_id, achievement)
);

-- The events are written where they happen, so no module has to remember to tell.
CREATE OR REPLACE FUNCTION notify_events() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME='job_applications' THEN
    IF TG_OP='INSERT' THEN
      INSERT INTO notifications(character_id,kind,subject)
        SELECT c.owner_id,'application',l.title FROM job_listings l JOIN companies c ON c.id=l.company_id WHERE l.id=NEW.listing_id;
    ELSIF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('hired','rejected') THEN
      INSERT INTO notifications(character_id,kind,subject)
        SELECT NEW.character_id,NEW.status,c.name FROM job_listings l JOIN companies c ON c.id=l.company_id WHERE l.id=NEW.listing_id;
    END IF;
  ELSIF TG_TABLE_NAME='friendships' THEN
    IF TG_OP='INSERT' AND NEW.accepted_at IS NULL THEN
      INSERT INTO notifications(character_id,kind,subject)
        SELECT CASE WHEN NEW.requested_by=NEW.a THEN NEW.b ELSE NEW.a END,'friend_request',name FROM characters WHERE id=NEW.requested_by;
    ELSIF TG_OP='UPDATE' AND OLD.accepted_at IS NULL AND NEW.accepted_at IS NOT NULL THEN
      INSERT INTO notifications(character_id,kind,subject)
        SELECT NEW.requested_by,'friend_accepted',name FROM characters WHERE id=CASE WHEN NEW.requested_by=NEW.a THEN NEW.b ELSE NEW.a END;
    END IF;
  ELSIF TG_TABLE_NAME='police_citations' THEN
    INSERT INTO notifications(character_id,kind) VALUES (NEW.target_id,'citation');
  ELSIF TG_TABLE_NAME='character_achievements' THEN
    INSERT INTO notifications(character_id,kind,subject) VALUES (NEW.character_id,'achievement',NEW.achievement);
  END IF;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS job_applications_notify ON job_applications;
CREATE TRIGGER job_applications_notify AFTER INSERT OR UPDATE ON job_applications FOR EACH ROW EXECUTE FUNCTION notify_events();
DROP TRIGGER IF EXISTS friendships_notify ON friendships;
CREATE TRIGGER friendships_notify AFTER INSERT OR UPDATE ON friendships FOR EACH ROW EXECUTE FUNCTION notify_events();
DROP TRIGGER IF EXISTS police_citations_notify ON police_citations;
CREATE TRIGGER police_citations_notify AFTER INSERT ON police_citations FOR EACH ROW EXECUTE FUNCTION notify_events();
DROP TRIGGER IF EXISTS character_achievements_notify ON character_achievements;
CREATE TRIGGER character_achievements_notify AFTER INSERT ON character_achievements FOR EACH ROW EXECUTE FUNCTION notify_events();

COMMIT;
