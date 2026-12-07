BEGIN;

ALTER TABLE tenders DROP CONSTRAINT tenders_kind_check;
ALTER TABLE tenders ADD CONSTRAINT tenders_kind_check CHECK (kind IN ('goods','build','municipal'));
ALTER TABLE tenders ADD COLUMN municipal_allocation_id uuid UNIQUE REFERENCES municipal_allocations(id);
ALTER TABLE tenders ADD CONSTRAINT tenders_municipal_allocation_check
  CHECK ((kind='municipal') = (municipal_allocation_id IS NOT NULL));

DROP INDEX tenders_day_kind;
CREATE UNIQUE INDEX tenders_day_kind ON tenders(day,kind) WHERE kind IN ('goods','build');

COMMIT;
