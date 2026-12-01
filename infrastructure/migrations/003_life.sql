BEGIN;

CREATE TABLE IF NOT EXISTS life_state (
    character_id uuid PRIMARY KEY REFERENCES characters(id),
    balance_minor integer NOT NULL CHECK (balance_minor >= 0),
    fullness smallint NOT NULL CHECK (fullness BETWEEN 0 AND 100),
    hydration smallint NOT NULL CHECK (hydration BETWEEN 0 AND 100),
    energy smallint NOT NULL CHECK (energy BETWEEN 0 AND 100),
    revision integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS inventory_items (
    character_id uuid NOT NULL REFERENCES characters(id),
    sku text NOT NULL,
    quantity integer NOT NULL CHECK (quantity > 0),
    PRIMARY KEY (character_id, sku)
);

CREATE TABLE IF NOT EXISTS ledger_accounts (
    id text PRIMARY KEY,
    character_id uuid UNIQUE REFERENCES characters(id)
);
INSERT INTO ledger_accounts (id) VALUES ('treasury'),('market') ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS ledger_transfers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    debit_account text NOT NULL REFERENCES ledger_accounts(id),
    credit_account text NOT NULL REFERENCES ledger_accounts(id),
    amount_minor integer NOT NULL CHECK (amount_minor > 0),
    reason text NOT NULL CHECK (reason IN ('starting_grant','market_buy')),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (debit_account <> credit_account)
);
CREATE INDEX IF NOT EXISTS ledger_debit_idx ON ledger_transfers (debit_account);
CREATE INDEX IF NOT EXISTS ledger_credit_idx ON ledger_transfers (credit_account);

CREATE OR REPLACE VIEW ledger_entries AS
SELECT id AS transfer_id, debit_account AS account_id, amount_minor AS delta_minor FROM ledger_transfers
UNION ALL
SELECT id, credit_account, -amount_minor FROM ledger_transfers;

CREATE TABLE IF NOT EXISTS life_actions (
    character_id uuid NOT NULL REFERENCES characters(id),
    request_id uuid NOT NULL,
    kind text NOT NULL CHECK (kind IN ('buy','consume')),
    sku text NOT NULL,
    transfer_id uuid UNIQUE REFERENCES ledger_transfers(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (character_id, request_id),
    CHECK ((kind = 'buy') = (transfer_id IS NOT NULL))
);

COMMIT;
