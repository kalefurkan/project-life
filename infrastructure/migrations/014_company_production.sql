BEGIN;

CREATE TABLE company_inventory (
  company_id uuid PRIMARY KEY REFERENCES companies(id),
  quantity integer NOT NULL CHECK (quantity BETWEEN 0 AND 30)
);

CREATE TABLE company_daily_sales (
  company_id uuid NOT NULL REFERENCES companies(id),
  day bigint NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 9),
  PRIMARY KEY(company_id,day)
);

ALTER TABLE ledger_transfers DROP CONSTRAINT ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (
  reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery','barber_service',
             'construction_work','office_work','company_capital','company_funding','company_withdrawal','payroll',
             'company_production','company_sale')
);

COMMIT;
