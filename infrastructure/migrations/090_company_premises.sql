-- §17: premises a company has bought are real entries in the land registry, owned by the company.
ALTER TABLE properties ADD COLUMN IF NOT EXISTS company_id uuid REFERENCES companies(id);
ALTER TABLE company_sites ADD COLUMN IF NOT EXISTS property_id text;
CREATE INDEX IF NOT EXISTS properties_company ON properties(company_id) WHERE company_id IS NOT NULL;
