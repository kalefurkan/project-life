BEGIN;

-- The city has many neighbourhoods; a room remembers the one it was entered from.
ALTER TABLE character_positions DROP CONSTRAINT IF EXISTS character_positions_zone_check;
ALTER TABLE character_positions ADD CONSTRAINT character_positions_zone_check CHECK (
  zone IN ('district','market','barber','office','lodging','ihlamur','school','university','police','jobs') OR zone ~ '^[wn]_[a-z]+$');
ALTER TABLE character_positions ADD COLUMN origin TEXT NOT NULL DEFAULT 'district'
  CHECK (origin IN ('district','ihlamur') OR origin ~ '^n_[a-z]+$');
-- Ihlamur used to be one small square, the rooms outside Çınar moved: those characters stand in Çınar again.
UPDATE character_positions SET zone='district',x=-4,z=1 WHERE zone IN ('ihlamur','w_airport','w_port','w_mine','w_rail','w_farm','w_fire','w_barracks','w_depot','w_garage','w_workshop','w_bakery');

ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (
  reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery','barber_service',
             'construction_work','office_work','company_capital','company_funding','company_withdrawal','payroll',
             'company_production','company_sale','starter_quest','apprenticeship','pension','tuition','profession_work','paid_leave',
             'company_fee','company_licence','company_site','company_vehicle','company_property','company_advert','company_deal',
             'tender_bond','tender_refund','tender_payment','company_purchase','company_assets','wage_guarantee','company_liquidation',
             'vehicle_rental','transit_fare')
);

COMMIT;
