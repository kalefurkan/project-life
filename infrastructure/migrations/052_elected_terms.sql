BEGIN;
ALTER TABLE government_offices ADD COLUMN elected_at timestamptz;
UPDATE government_offices g SET elected_at=g.appointed_at
WHERE EXISTS (SELECT 1 FROM municipal_election_results r WHERE r.office_id=g.office_id AND r.winner_id=g.character_id
 AND r.election_at+interval '48 hours'=g.appointed_at);
CREATE VIEW municipal_council_members AS
SELECT r.district_id,(candidate->>'candidateId')::uuid AS character_id,r.term_ends_at
FROM municipal_council_results r CROSS JOIN LATERAL jsonb_array_elements(r.candidates) candidate
WHERE r.election_at=(SELECT max(election_at) FROM municipal_council_results)
  AND (candidate->>'winner')::boolean;
COMMIT;
