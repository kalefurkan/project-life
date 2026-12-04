BEGIN;

-- §16: transfers, salary account, term deposits and loans. Interest moves to and from the treasury.
ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (
  reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery','barber_service',
             'construction_work','office_work','company_capital','company_funding','company_withdrawal','payroll',
             'company_production','company_sale','starter_quest','apprenticeship','pension','tuition','profession_work','paid_leave',
             'company_fee','company_licence','company_site','company_vehicle','company_property','company_advert','company_deal',
             'tender_bond','tender_refund','tender_payment','company_purchase','company_assets','wage_guarantee','company_liquidation',
             'vehicle_rental','transit_fare','vat','income_tax','premium_purchase',
             'bank_transfer','salary_account','term_deposit','term_deposit_return','deposit_interest','loan_disbursement','loan_repayment')
);

ALTER TABLE life_state ADD COLUMN IF NOT EXISTS salary_to_bank boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS bank_term_deposits (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id uuid NOT NULL REFERENCES characters(id),
    term text NOT NULL CHECK (term IN ('short','long')),
    amount_minor bigint NOT NULL CHECK (amount_minor > 0),
    interest_minor bigint NOT NULL CHECK (interest_minor >= 0),
    matures_day integer NOT NULL,
    opened_at timestamptz NOT NULL DEFAULT now(),
    closed_at timestamptz
);
CREATE INDEX IF NOT EXISTS bank_term_deposits_open ON bank_term_deposits(matures_day) WHERE closed_at IS NULL;

CREATE TABLE IF NOT EXISTS bank_loans (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id uuid NOT NULL REFERENCES characters(id),
    company_id uuid REFERENCES companies(id),
    kind text NOT NULL CHECK (kind IN ('personal','vehicle','mortgage','commercial')),
    principal_minor bigint NOT NULL CHECK (principal_minor > 0),
    total_minor bigint NOT NULL CHECK (total_minor >= principal_minor),
    instalment_minor bigint NOT NULL CHECK (instalment_minor > 0),
    paid_minor bigint NOT NULL DEFAULT 0 CHECK (paid_minor >= 0),
    overdue_minor bigint NOT NULL DEFAULT 0 CHECK (overdue_minor >= 0),
    next_day integer NOT NULL,
    on_time integer NOT NULL DEFAULT 0,
    missed integer NOT NULL DEFAULT 0,
    opened_at timestamptz NOT NULL DEFAULT now(),
    closed_at timestamptz,
    CHECK ((kind = 'commercial') = (company_id IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS bank_loans_one_open ON bank_loans(character_id, kind) WHERE closed_at IS NULL;
CREATE INDEX IF NOT EXISTS bank_loans_due ON bank_loans(next_day) WHERE closed_at IS NULL;

COMMIT;
