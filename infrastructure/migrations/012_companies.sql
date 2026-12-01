BEGIN;

ALTER TABLE ledger_transfers DROP CONSTRAINT IF EXISTS ledger_transfers_reason_check;
ALTER TABLE ledger_transfers ADD CONSTRAINT ledger_transfers_reason_check CHECK (
  reason IN ('starting_grant','market_buy','bank_deposit','bank_withdraw','market_work','courier_delivery','barber_service',
             'construction_work','office_work','company_capital','company_funding','company_withdrawal','payroll')
);

-- A company owns its own ledger account; its money never mixes with the owner's wallet.
CREATE TABLE IF NOT EXISTS companies (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id uuid NOT NULL REFERENCES characters(id),
    name text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 40),
    kind text NOT NULL CHECK (kind IN ('sole','limited')),
    sector text NOT NULL CHECK (sector IN ('retail','services','construction','logistics','technology')),
    account_id text NOT NULL UNIQUE REFERENCES ledger_accounts(id),
    balance_minor integer NOT NULL DEFAULT 0 CHECK (balance_minor >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    closed_at timestamptz
);
-- Names are unique ignoring case, including the Turkish dotted and dotless i (Yılmaz = YILMAZ).
CREATE UNIQUE INDEX IF NOT EXISTS companies_name_open ON companies (lower(translate(name,'ıİ','iI'))) WHERE closed_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS companies_one_per_owner ON companies (owner_id) WHERE closed_at IS NULL;

CREATE TABLE IF NOT EXISTS job_listings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES companies(id),
    title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 40),
    wage_minor integer NOT NULL CHECK (wage_minor > 0),
    slots integer NOT NULL CHECK (slots BETWEEN 1 AND 10),
    filled integer NOT NULL DEFAULT 0 CHECK (filled BETWEEN 0 AND 10),
    min_age smallint NOT NULL DEFAULT 16 CHECK (min_age >= 16),
    status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (filled <= slots)
);
CREATE INDEX IF NOT EXISTS job_listings_open ON job_listings (company_id) WHERE status = 'open';

CREATE TABLE IF NOT EXISTS job_applications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id uuid NOT NULL REFERENCES job_listings(id),
    character_id uuid NOT NULL REFERENCES characters(id),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','hired','rejected','withdrawn')),
    created_at timestamptz NOT NULL DEFAULT now(),
    decided_at timestamptz,
    UNIQUE (listing_id, character_id),
    CHECK ((status = 'pending') = (decided_at IS NULL))
);
CREATE INDEX IF NOT EXISTS job_applications_character ON job_applications (character_id, status);

-- Employment contract: one active job at a time per character.
CREATE TABLE IF NOT EXISTS company_staff (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES companies(id),
    character_id uuid NOT NULL REFERENCES characters(id),
    listing_id uuid REFERENCES job_listings(id),
    position text NOT NULL CHECK (char_length(position) BETWEEN 3 AND 40),
    wage_minor integer NOT NULL CHECK (wage_minor > 0),
    hired_at timestamptz NOT NULL DEFAULT now(),
    last_paid_day bigint NOT NULL,
    ended_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS company_staff_one_job ON company_staff (character_id) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS company_staff_company ON company_staff (company_id) WHERE ended_at IS NULL;

-- One row per employee per game day. Unpaid rows are arrears: earned wages that a poor company still owes.
CREATE TABLE IF NOT EXISTS payroll_records (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id uuid NOT NULL REFERENCES company_staff(id),
    company_id uuid NOT NULL REFERENCES companies(id),
    character_id uuid NOT NULL REFERENCES characters(id),
    day bigint NOT NULL,
    amount_minor integer NOT NULL CHECK (amount_minor > 0),
    status text NOT NULL CHECK (status IN ('paid','unpaid')),
    transfer_id uuid UNIQUE REFERENCES ledger_transfers(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    paid_at timestamptz,
    UNIQUE (staff_id, day),
    CHECK ((status = 'paid') = (transfer_id IS NOT NULL)),
    CHECK ((status = 'paid') = (paid_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS payroll_unpaid ON payroll_records (company_id, day) WHERE status = 'unpaid';

-- Repeat protection for company requests: same request id and same content returns the current state.
CREATE TABLE IF NOT EXISTS company_actions (
    character_id uuid NOT NULL REFERENCES characters(id),
    request_id uuid NOT NULL,
    kind text NOT NULL,
    digest text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (character_id, request_id)
);

COMMIT;
