BEGIN;
ALTER TABLE parties ADD COLUMN next_ballot_day double precision;
UPDATE parties SET next_ballot_day=game_days_now()+12 WHERE status='active';
COMMIT;
