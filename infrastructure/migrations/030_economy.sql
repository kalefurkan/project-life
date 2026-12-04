BEGIN;

-- §15: taxes go to the treasury; premium currency has its own issuer account and never mixes with game money.
ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (
  reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery','barber_service',
             'construction_work','office_work','company_capital','company_funding','company_withdrawal','payroll',
             'company_production','company_sale','starter_quest','apprenticeship','pension','tuition','profession_work','paid_leave',
             'company_fee','company_licence','company_site','company_vehicle','company_property','company_advert','company_deal',
             'tender_bond','tender_refund','tender_payment','company_purchase','company_assets','wage_guarantee','company_liquidation',
             'vehicle_rental','transit_fare','vat','income_tax','premium_purchase')
);
INSERT INTO ledger_accounts(id) VALUES ('premium_issuer') ON CONFLICT DO NOTHING;

-- A premium credit exists only for a purchase the store confirmed; one receipt credits once.
CREATE TABLE IF NOT EXISTS premium_purchases (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id uuid NOT NULL REFERENCES characters(id),
    provider text NOT NULL CHECK (char_length(provider) BETWEEN 2 AND 20),
    receipt text NOT NULL CHECK (char_length(receipt) BETWEEN 4 AND 200),
    amount integer NOT NULL CHECK (amount > 0 AND amount <= 100000),
    transfer_id uuid NOT NULL REFERENCES ledger_transfers(id),
    verified_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (provider, receipt)
);

COMMIT;
