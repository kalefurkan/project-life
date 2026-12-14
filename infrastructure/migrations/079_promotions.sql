BEGIN;

-- §36: a job advert shown first, or a company shown as sponsored in the news, until a moment.
CREATE TABLE IF NOT EXISTS premium_promotions (
    target uuid PRIMARY KEY,
    kind text NOT NULL CHECK (kind IN ('listing','advert')),
    company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    until_at timestamptz NOT NULL
);

COMMIT;
