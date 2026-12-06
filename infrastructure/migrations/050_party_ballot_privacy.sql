BEGIN;
CREATE TABLE party_vote_receipts (
 ballot_id uuid NOT NULL REFERENCES party_ballots(id) ON DELETE CASCADE,
 voter_id uuid NOT NULL REFERENCES characters(id),
 PRIMARY KEY(ballot_id,voter_id)
);
CREATE TABLE party_vote_totals (
 ballot_id uuid NOT NULL REFERENCES party_ballots(id) ON DELETE CASCADE,
 candidate_id uuid NOT NULL REFERENCES characters(id),
 votes integer NOT NULL CHECK(votes>0),PRIMARY KEY(ballot_id,candidate_id)
);
INSERT INTO party_vote_receipts SELECT ballot_id,voter_id FROM party_votes;
INSERT INTO party_vote_totals SELECT ballot_id,candidate_id,count(*) FROM party_votes GROUP BY ballot_id,candidate_id;
DROP TABLE party_votes;
ALTER TABLE party_ballots ADD COLUMN winner_id uuid REFERENCES characters(id);
COMMIT;
