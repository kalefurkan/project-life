-- §19 production and supply chains.
-- What a company holds of each good, by quality; the asking price is set per good (null: not for sale).
CREATE TABLE IF NOT EXISTS company_goods (
  company_id uuid NOT NULL REFERENCES companies(id),
  good text NOT NULL,
  quality smallint NOT NULL CHECK (quality BETWEEN 1 AND 3),
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  PRIMARY KEY (company_id, good, quality)
);
CREATE TABLE IF NOT EXISTS company_good_prices (
  company_id uuid NOT NULL REFERENCES companies(id),
  good text NOT NULL,
  price_minor integer NOT NULL CHECK (price_minor > 0),
  PRIMARY KEY (company_id, good)
);
-- A batch in the making: the inputs are already taken, the output arrives at ready_at.
CREATE TABLE IF NOT EXISTS production_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  good text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  quality smallint NOT NULL CHECK (quality BETWEEN 1 AND 3),
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ready_at timestamptz NOT NULL,
  done_at timestamptz
);
CREATE INDEX IF NOT EXISTS production_runs_open ON production_runs(company_id) WHERE done_at IS NULL;
-- Every sale along a chain: who sold, who bought, who carried it and what each part cost.
CREATE TABLE IF NOT EXISTS supply_shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  good text NOT NULL,
  quality smallint NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  seller_company uuid REFERENCES companies(id),          -- null: an NPC producer
  buyer_company uuid REFERENCES companies(id),           -- null: a player or a building site
  buyer_character uuid REFERENCES characters(id),
  carrier_company uuid REFERENCES companies(id),         -- null: the NPC carrier or no carrying
  from_hood text NOT NULL,
  to_hood text NOT NULL,
  goods_minor integer NOT NULL CHECK (goods_minor >= 0),
  carry_minor integer NOT NULL CHECK (carry_minor >= 0),
  purpose text NOT NULL CHECK (purpose IN ('input','shelf','furniture','site')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS supply_shipments_recent ON supply_shipments(created_at DESC);
-- Admin override of the NPC share of purchases (null: automatic).
CREATE TABLE IF NOT EXISTS supply_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  npc_share numeric CHECK (npc_share IS NULL OR npc_share BETWEEN 0 AND 1),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
INSERT INTO supply_settings(id) VALUES (true) ON CONFLICT DO NOTHING;
-- Two new money flows: buying goods along a chain and paying for carrying them.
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
             'construction_contract','construction_payment','construction_fee','construction_material','machine_purchase','machine_hire','construction_wage',
             'supply_purchase','supply_carry')
);
