BEGIN;

-- §18: the building plots moved out of the neighbourhoods to growth areas north of the city (`g_` zones).
-- Characters can stand in them, so positions and remembered origins accept them.
ALTER TABLE character_positions DROP CONSTRAINT IF EXISTS character_positions_zone_check;
ALTER TABLE character_positions ADD CONSTRAINT character_positions_zone_check CHECK (
  zone IN ('district','market','barber','office','lodging','ihlamur','school','university','police','jobs') OR zone ~ '^[wng]_[a-z]+$');
ALTER TABLE character_positions DROP CONSTRAINT IF EXISTS character_positions_origin_check;
ALTER TABLE character_positions ADD CONSTRAINT character_positions_origin_check CHECK (origin IN ('district','ihlamur') OR origin ~ '^[ng]_[a-z]+$');

-- Land used to lie inside the neighbourhoods (`<hood>:land:<n>`). Plots nobody owns are dropped; plots a player owns
-- stay in the books but are no longer in the stock, so the registry does not list them (see PROGRESS §18).
DELETE FROM property_furniture WHERE property_id IN (SELECT id FROM properties WHERE id ~ '^(district|ihlamur|n_[a-z]+):land:' AND owner_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM construction_projects p WHERE p.property_id=properties.id) AND NOT EXISTS (SELECT 1 FROM tenders t WHERE t.property_id=properties.id)
  AND NOT EXISTS (SELECT 1 FROM bank_loans l WHERE l.property_id=properties.id) AND NOT EXISTS (SELECT 1 FROM properties c WHERE c.parent_id=properties.id));
DELETE FROM properties WHERE id ~ '^(district|ihlamur|n_[a-z]+):land:' AND owner_id IS NULL AND type='land'
  AND NOT EXISTS (SELECT 1 FROM construction_projects p WHERE p.property_id=properties.id) AND NOT EXISTS (SELECT 1 FROM tenders t WHERE t.property_id=properties.id)
  AND NOT EXISTS (SELECT 1 FROM bank_loans l WHERE l.property_id=properties.id) AND NOT EXISTS (SELECT 1 FROM properties c WHERE c.parent_id=properties.id);

COMMIT;
