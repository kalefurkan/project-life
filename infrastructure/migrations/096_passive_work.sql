-- V2.1 passive work: while the character stands at the workplace with an open shift and is online, the shift earns a smaller share of its pay without duties.
BEGIN;
ALTER TABLE work_shifts ADD COLUMN IF NOT EXISTS passive_hours numeric(6,3) NOT NULL DEFAULT 0 CHECK (passive_hours >= 0);
ALTER TABLE work_shifts ADD COLUMN IF NOT EXISTS passive_mark_day float8;
COMMIT;
