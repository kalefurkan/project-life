BEGIN;

CREATE TABLE parties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  color text NOT NULL,
  logo text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active')),
  topics text[] NOT NULL DEFAULT '{}',
  promises text[] NOT NULL DEFAULT '{}',
  founded_at timestamptz
);
CREATE TABLE party_members (
  character_id uuid PRIMARY KEY REFERENCES characters(id),
  party_id uuid NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  role text NOT NULL CHECK(role IN ('chair','board','member')),
  joined_day double precision NOT NULL DEFAULT game_days_now(),
  confirmed boolean NOT NULL DEFAULT false
);
CREATE INDEX party_members_by_party ON party_members(party_id);
CREATE UNIQUE INDEX party_one_chair ON party_members(party_id) WHERE role='chair';
CREATE TABLE party_applications (
  party_id uuid NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  character_id uuid NOT NULL REFERENCES characters(id),
  PRIMARY KEY(party_id,character_id)
);
CREATE TABLE party_nominees (
  party_id uuid NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  office_id text NOT NULL,
  character_id uuid NOT NULL REFERENCES party_members(character_id) ON DELETE CASCADE,
  PRIMARY KEY(party_id,office_id)
);
CREATE TABLE party_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  party_id uuid NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  organizer_id uuid NOT NULL REFERENCES characters(id),
  kind text NOT NULL CHECK(kind IN ('meeting','campaign')),
  topic text NOT NULL,
  game_day double precision NOT NULL
);
CREATE TABLE party_ballots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  party_id uuid NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  ends_day double precision NOT NULL,
  settled boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX party_one_ballot ON party_ballots(party_id) WHERE NOT settled;
CREATE TABLE party_electors (
  ballot_id uuid NOT NULL REFERENCES party_ballots(id) ON DELETE CASCADE,
  character_id uuid NOT NULL REFERENCES characters(id),
  PRIMARY KEY(ballot_id,character_id)
);
CREATE TABLE party_votes (
  ballot_id uuid NOT NULL,
  voter_id uuid NOT NULL,
  candidate_id uuid NOT NULL,
  PRIMARY KEY(ballot_id,voter_id),
  FOREIGN KEY(ballot_id,voter_id) REFERENCES party_electors(ballot_id,character_id),
  FOREIGN KEY(ballot_id,candidate_id) REFERENCES party_electors(ballot_id,character_id)
);
CREATE INDEX party_events_recent ON party_events(party_id,game_day DESC);
CREATE TABLE party_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  party_id uuid NOT NULL,
  actor_id uuid NOT NULL REFERENCES characters(id),
  action text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX party_audit_recent ON party_audit(party_id,id DESC);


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
             'supply_purchase','supply_carry','party_fee','party_donation','party_campaign')
);

COMMIT;
