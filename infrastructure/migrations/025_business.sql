BEGIN;

ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (
  reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery','barber_service',
             'construction_work','office_work','company_capital','company_funding','company_withdrawal','payroll',
             'company_production','company_sale','starter_quest','apprenticeship','pension','tuition','profession_work','paid_leave',
             'company_fee','company_licence','company_site','company_vehicle','company_property','company_advert','company_deal',
             'tender_bond','tender_refund','tender_payment','company_purchase','company_assets','wage_guarantee','company_liquidation')
);
-- The wage guarantee fund lives on registration and licence fees; tender bonds wait in their own account.
INSERT INTO ledger_accounts(id) VALUES ('wage_guarantee'),('tender_bonds') ON CONFLICT DO NOTHING;

ALTER TABLE companies DROP CONSTRAINT companies_kind_check;
ALTER TABLE companies ADD CONSTRAINT companies_kind_check CHECK (kind IN ('sole','limited','joint','holding','construction','technology','logistics','retail','production','services','restaurant','hotel','realestate','agriculture'));
ALTER TABLE companies DROP CONSTRAINT companies_sector_check;
ALTER TABLE companies ADD CONSTRAINT companies_sector_check CHECK (sector IN ('retail','services','construction','logistics','technology','production','restaurant','hotel','realestate','agriculture'));
ALTER TABLE companies ADD COLUMN logo text NOT NULL DEFAULT 'store';
ALTER TABLE companies ADD COLUMN logo_color text NOT NULL DEFAULT 'green';
ALTER TABLE companies ADD COLUMN registry bigint GENERATED ALWAYS AS IDENTITY UNIQUE;   -- tax and bank account numbers derive from it
ALTER TABLE companies ADD COLUMN price_minor integer CHECK (price_minor > 0);            -- NULL: the usual price of the product
ALTER TABLE companies ADD COLUMN asking_minor integer CHECK (asking_minor > 0);          -- for sale
ALTER TABLE companies ADD COLUMN active boolean NOT NULL DEFAULT true;                   -- the company its owner manages now
ALTER TABLE companies ADD COLUMN close_reason text CHECK (close_reason IN ('closed','bankrupt'));
-- A holding owner has several companies, and manages one at a time.
DROP INDEX companies_one_per_owner;
CREATE UNIQUE INDEX companies_one_per_owner ON companies (owner_id) WHERE closed_at IS NULL AND active;

CREATE TABLE company_licences (
  company_id uuid NOT NULL REFERENCES companies(id),
  licence text NOT NULL,
  fee_minor integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (company_id,licence)
);
CREATE TABLE company_sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  site text NOT NULL,
  main boolean NOT NULL,
  owned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (company_id,site)
);
CREATE UNIQUE INDEX company_sites_one_main ON company_sites(company_id) WHERE main;
-- Companies from before this rule keep working: a licence of their sector and a place in the plaza.
INSERT INTO company_licences(company_id,licence,fee_minor) SELECT id,sector,0 FROM companies WHERE closed_at IS NULL;
INSERT INTO company_sites(company_id,site,main) SELECT id,'plaza',true FROM companies WHERE closed_at IS NULL;

CREATE TABLE company_vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  model text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX company_vehicles_company ON company_vehicles(company_id);
CREATE TABLE company_adverts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  campaign text NOT NULL,
  from_day bigint NOT NULL,
  until_day bigint NOT NULL                    -- last day it works
);
CREATE INDEX company_adverts_company ON company_adverts(company_id,until_day);
CREATE TABLE company_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  name text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 40),
  area text NOT NULL CHECK (area IN ('general','operations','hr')),
  UNIQUE (company_id,name)
);
CREATE TABLE company_positions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 40),
  wage_minor integer NOT NULL CHECK (wage_minor > 0),
  UNIQUE (company_id,title)
);
ALTER TABLE company_staff ADD COLUMN unit_id uuid REFERENCES company_units(id) ON DELETE SET NULL;

CREATE TABLE company_deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposer_id uuid NOT NULL REFERENCES companies(id),
  partner_id uuid NOT NULL REFERENCES companies(id),
  seller_id uuid NOT NULL REFERENCES companies(id),
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_minor integer NOT NULL CHECK (unit_minor > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','refused','withdrawn')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  decided_at timestamptz,
  CHECK (proposer_id <> partner_id AND seller_id IN (proposer_id,partner_id)),
  CHECK ((status = 'pending') = (decided_at IS NULL))
);
CREATE INDEX company_deals_proposer ON company_deals(proposer_id,created_at DESC);
CREATE INDEX company_deals_partner ON company_deals(partner_id,created_at DESC);

CREATE TABLE tenders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day bigint NOT NULL UNIQUE,                  -- one public tender a game day
  title text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  max_minor integer NOT NULL CHECK (max_minor > 0),
  closes_day bigint NOT NULL,                  -- bids are opened on this day
  due_day bigint NOT NULL,                     -- last day to deliver
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','awarded','delivered','failed','void'))
);
CREATE TABLE tender_bids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tender_id uuid NOT NULL REFERENCES tenders(id),
  company_id uuid NOT NULL REFERENCES companies(id),
  amount_minor integer NOT NULL CHECK (amount_minor > 0),
  bond_minor integer NOT NULL CHECK (bond_minor > 0),
  status text NOT NULL DEFAULT 'sealed' CHECK (status IN ('sealed','won','lost','delivered','failed')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (tender_id,company_id)
);
CREATE UNIQUE INDEX tender_bids_one_winner ON tender_bids(tender_id) WHERE status IN ('won','delivered');

ALTER TABLE company_inventory DROP CONSTRAINT company_inventory_quantity_check;
ALTER TABLE company_inventory ADD CONSTRAINT company_inventory_quantity_check CHECK (quantity >= 0);
ALTER TABLE company_daily_sales DROP CONSTRAINT company_daily_sales_quantity_check;
ALTER TABLE company_daily_sales ADD CONSTRAINT company_daily_sales_quantity_check CHECK (quantity > 0);

COMMIT;
