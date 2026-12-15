-- V2 (kararlar 27, 28): the presidency lasts 30 real days and nobody holds it for more than 2 terms in a row.
BEGIN;
ALTER TABLE presidency_election_calendar ALTER COLUMN cycle_days SET DEFAULT 30;
UPDATE presidency_election_calendar SET cycle_days=30 WHERE cycle_days=90;
ALTER TABLE presidency_election_results ADD COLUMN IF NOT EXISTS winner_id uuid REFERENCES characters(id);
COMMIT;
