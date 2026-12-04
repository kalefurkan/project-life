BEGIN;

-- §17: player property. The stock is fixed in config; a row exists once a property has been bought.
ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (
  reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery','barber_service',
             'construction_work','office_work','company_capital','company_funding','company_withdrawal','payroll',
             'company_production','company_sale','starter_quest','apprenticeship','pension','tuition','profession_work','paid_leave',
             'company_fee','company_licence','company_site','company_vehicle','company_property','company_advert','company_deal',
             'tender_bond','tender_refund','tender_payment','company_purchase','company_assets','wage_guarantee','company_liquidation',
             'vehicle_rental','transit_fare','vat','income_tax','premium_purchase',
             'bank_transfer','salary_account','term_deposit','term_deposit_return','deposit_interest','loan_disbursement','loan_repayment',
             'property_purchase','property_sale','property_rent','property_upkeep','property_tax','property_development',
             'property_build','property_permit','furniture_purchase')
);

CREATE TABLE IF NOT EXISTS properties (
    id text PRIMARY KEY CHECK (char_length(id) BETWEEN 5 AND 60),
    hood text NOT NULL,
    type text NOT NULL,
    owner_id uuid REFERENCES characters(id),
    development smallint NOT NULL DEFAULT 0 CHECK (development BETWEEN 0 AND 3),
    use text NOT NULL,
    sale_minor bigint CHECK (sale_minor > 0),
    rent_minor bigint CHECK (rent_minor > 0),
    tenant_id uuid REFERENCES characters(id),
    rent_paid_day integer,
    charged_day integer NOT NULL,
    arrears_minor bigint NOT NULL DEFAULT 0 CHECK (arrears_minor >= 0),
    build_type text,
    build_done_day integer,
    bought_at timestamptz NOT NULL DEFAULT now(),
    CHECK (tenant_id IS NULL OR tenant_id <> owner_id)
);
CREATE INDEX IF NOT EXISTS properties_owner ON properties(owner_id);
-- One rented home or workplace per player at a time.
CREATE UNIQUE INDEX IF NOT EXISTS properties_one_tenancy ON properties(tenant_id) WHERE tenant_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS property_furniture (
    property_id text NOT NULL REFERENCES properties(id),
    slot text NOT NULL,
    item text NOT NULL,
    PRIMARY KEY (property_id, slot)
);

-- A mortgage pays for one property.
ALTER TABLE bank_loans ADD COLUMN IF NOT EXISTS property_id text REFERENCES properties(id);

COMMIT;
