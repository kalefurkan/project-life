-- §26: the ladder walked inside a profession that has several (the soldier: officer, NCO, enlisted).
ALTER TABLE profession_progress ADD COLUMN track text CHECK (track IN ('officer','nco','enlisted'));
UPDATE profession_progress SET track='officer',rank=least(rank+1,6) WHERE profession='soldier';
