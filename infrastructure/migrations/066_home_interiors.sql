-- §31: flats, houses and villas have an inside. Everybody in one shares a zone; `place` says which property's copy.
ALTER TABLE character_positions DROP CONSTRAINT IF EXISTS character_positions_zone_check;
ALTER TABLE character_positions ADD CONSTRAINT character_positions_zone_check CHECK (
  zone IN ('district','market','barber','office','lodging','ihlamur','school','university','police','jobs','apartment','house','villa') OR zone ~ '^[wng]_[a-z]+$');
ALTER TABLE character_positions ADD COLUMN IF NOT EXISTS place text NOT NULL DEFAULT '' CHECK (char_length(place)<=60);

-- Guests the owner or tenant let in. A property row exists as soon as somebody owns or rents it.
CREATE TABLE IF NOT EXISTS property_guests (
    property_id text NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    guest_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    invited_by uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    invited_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (property_id,guest_id)
);
CREATE INDEX IF NOT EXISTS property_guests_guest ON property_guests(guest_id);

-- A new owner or tenant starts with an empty guest list, wherever in the code the change happens.
CREATE OR REPLACE FUNCTION property_guests_reset() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id THEN
    DELETE FROM property_guests WHERE property_id=NEW.id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS property_guests_reset ON properties;
CREATE TRIGGER property_guests_reset AFTER UPDATE OF owner_id,tenant_id ON properties FOR EACH ROW EXECUTE FUNCTION property_guests_reset();
