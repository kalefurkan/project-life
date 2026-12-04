BEGIN;

-- §18: construction projects of contractor companies, their stock, machines, hired operators and work on the plot.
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
             'property_build','property_permit','furniture_purchase',
             'construction_contract','construction_payment','construction_fee','construction_material','machine_purchase','machine_hire','construction_wage')
);
INSERT INTO ledger_accounts(id) VALUES ('construction_escrow') ON CONFLICT DO NOTHING;

-- A plot the city has put out to tender cannot be bought meanwhile.
ALTER TABLE properties ADD COLUMN IF NOT EXISTS reserved boolean NOT NULL DEFAULT false;
-- Apartments of a finished block belong to it.
ALTER TABLE properties ADD COLUMN IF NOT EXISTS parent_id text REFERENCES properties(id);

ALTER TABLE tenders ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'goods' CHECK (kind IN ('goods','build'));
ALTER TABLE tenders ADD COLUMN IF NOT EXISTS property_id text REFERENCES properties(id);
ALTER TABLE tenders ADD COLUMN IF NOT EXISTS build_type text;
ALTER TABLE tenders DROP CONSTRAINT IF EXISTS tenders_day_key;
CREATE UNIQUE INDEX IF NOT EXISTS tenders_day_kind ON tenders(day, kind);

CREATE TABLE IF NOT EXISTS company_machines (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES companies(id),
    model text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS company_machines_company ON company_machines(company_id);

CREATE TABLE IF NOT EXISTS construction_projects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id text NOT NULL REFERENCES properties(id),
    company_id uuid NOT NULL REFERENCES companies(id),
    client_id uuid REFERENCES characters(id),          -- NULL: the city, through a tender
    tender_id uuid REFERENCES tenders(id),
    build_type text NOT NULL,
    size smallint NOT NULL CHECK (size BETWEEN 1 AND 3),
    price_minor bigint NOT NULL CHECK (price_minor >= 0),
    status text NOT NULL DEFAULT 'offered' CHECK (status IN ('offered','active','done','cancelled')),
    stage smallint NOT NULL DEFAULT 1 CHECK (stage BETWEEN 1 AND 15),
    progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0),
    plan_days smallint[] NOT NULL DEFAULT '{}',
    started_day integer,
    stage_day integer,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    finished_at timestamptz
);
-- One open project per plot.
CREATE UNIQUE INDEX IF NOT EXISTS construction_projects_one_open ON construction_projects(property_id) WHERE status IN ('offered','active');

CREATE TABLE IF NOT EXISTS construction_stock (
    project_id uuid NOT NULL REFERENCES construction_projects(id),
    material text NOT NULL,
    quantity integer NOT NULL CHECK (quantity >= 0),
    PRIMARY KEY (project_id, material)
);
CREATE TABLE IF NOT EXISTS construction_hires (
    project_id uuid NOT NULL REFERENCES construction_projects(id),
    stage smallint NOT NULL,
    machine text NOT NULL,
    PRIMARY KEY (project_id, stage)
);
CREATE TABLE IF NOT EXISTS construction_work (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL REFERENCES construction_projects(id),
    character_id uuid NOT NULL REFERENCES characters(id),
    stage smallint NOT NULL,
    ready_at timestamptz NOT NULL,
    done_at timestamptz,
    transfer_id uuid REFERENCES ledger_transfers(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS construction_work_one_open ON construction_work(character_id) WHERE done_at IS NULL;

COMMIT;
