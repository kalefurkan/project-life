-- V2 karar 33: general player-to-player contracts with the payment held in escrow until the work is confirmed.
BEGIN;
CREATE TABLE IF NOT EXISTS player_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposer_id uuid NOT NULL REFERENCES characters(id),
  other_id uuid NOT NULL REFERENCES characters(id),
  payer_id uuid NOT NULL REFERENCES characters(id),      -- one of the two: who pays
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 80),
  terms text NOT NULL CHECK (char_length(terms) BETWEEN 3 AND 500),
  amount_minor bigint NOT NULL CHECK (amount_minor BETWEEN 1 AND 100000000),
  status text NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','active','delivered','completed','disputed','declined','cancelled','refunded')),
  due_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  accepted_at timestamptz,
  delivered_at timestamptz,
  closed_at timestamptz,
  CHECK (proposer_id<>other_id AND payer_id IN (proposer_id,other_id))
);
CREATE INDEX IF NOT EXISTS player_contracts_proposer ON player_contracts(proposer_id,status);
CREATE INDEX IF NOT EXISTS player_contracts_other ON player_contracts(other_id,status);
CREATE INDEX IF NOT EXISTS player_contracts_payer ON player_contracts(payer_id);
INSERT INTO ledger_accounts(id) VALUES ('player_contract_escrow') ON CONFLICT DO NOTHING;

DO $$
DECLARE previous_check text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO previous_check FROM pg_constraint WHERE conname='ledger_transfers_reason_check';
  IF previous_check NOT LIKE '%player_contract_escrow%' THEN
    ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
    EXECUTE 'ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK ((reason IN (''player_contract_escrow'',''player_contract_payment'',''player_contract_refund'')) OR ' || substr(previous_check, 7) || ')';
  END IF;
END $$;
COMMIT;
