-- §19: goods bought from another neighbourhood are on the road for a while before they reach the buyer's store.
CREATE TABLE IF NOT EXISTS supply_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  good text NOT NULL,
  quality smallint NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  from_hood text NOT NULL,
  to_hood text NOT NULL,
  ready_at timestamptz NOT NULL,
  done_at timestamptz
);
CREATE INDEX IF NOT EXISTS supply_deliveries_open ON supply_deliveries(company_id) WHERE done_at IS NULL;
