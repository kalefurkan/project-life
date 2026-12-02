ALTER TABLE character_positions DROP CONSTRAINT character_positions_zone_check;
ALTER TABLE character_positions ADD CHECK (zone IN ('district','market','barber','office','lodging','ihlamur'));
