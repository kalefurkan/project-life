BEGIN;

-- §37: NPC workers a company may take on while no player applies, what NPC customers bought, and NPC requests.
CREATE TABLE IF NOT EXISTS npc_workers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    name text NOT NULL,
    paid_until timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS npc_workers_company ON npc_workers(company_id);

CREATE TABLE IF NOT EXISTS npc_sales (
    company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    day date NOT NULL,
    units integer NOT NULL DEFAULT 0,
    amount_minor integer NOT NULL DEFAULT 0,
    PRIMARY KEY (company_id, day)
);

CREATE TABLE IF NOT EXISTS npc_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    day date NOT NULL,
    slot integer NOT NULL,
    kind text NOT NULL CHECK (kind IN ('bring','visit')),
    npc_name text NOT NULL,
    sku text,
    quantity integer,
    hood text,
    reward_minor integer NOT NULL,
    done_at timestamptz,
    UNIQUE (character_id, day, slot)
);

DO $$
DECLARE previous_check text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO previous_check FROM pg_constraint WHERE conname='ledger_transfers_reason_check';
  IF previous_check NOT LIKE '%npc_task%' THEN
    ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
    EXECUTE 'ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK ((reason IN (''npc_task'',''npc_sale'',''npc_wage'')) OR ' || substr(previous_check, 7) || ')';
  END IF;
END $$;

COMMIT;
