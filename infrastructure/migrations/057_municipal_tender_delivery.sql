BEGIN;

ALTER TABLE tenders ADD COLUMN municipal_progress integer NOT NULL DEFAULT 0
  CHECK (municipal_progress BETWEEN 0 AND 3);
ALTER TABLE tenders ADD COLUMN municipal_accepted_by uuid REFERENCES characters(id);
ALTER TABLE tenders ADD COLUMN municipal_accepted_at timestamptz;
ALTER TABLE tenders ADD COLUMN municipal_payment_id uuid UNIQUE REFERENCES ledger_transfers(id);
ALTER TABLE tenders ADD CONSTRAINT tenders_municipal_receipt_check CHECK (
  (kind='municipal' AND status='delivered') =
  (municipal_progress=3 AND municipal_accepted_by IS NOT NULL AND municipal_accepted_at IS NOT NULL AND municipal_payment_id IS NOT NULL)
);

CREATE TABLE municipal_tender_work (
  tender_id uuid NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
  character_id uuid NOT NULL REFERENCES characters(id),
  step integer NOT NULL CHECK (step BETWEEN 1 AND 3),
  ready_at timestamptz NOT NULL,
  done_at timestamptz,
  PRIMARY KEY(tender_id,character_id,step)
);
CREATE UNIQUE INDEX municipal_tender_work_one_done ON municipal_tender_work(tender_id,step) WHERE done_at IS NOT NULL;

COMMIT;
