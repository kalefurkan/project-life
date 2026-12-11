-- §31: a home's refrigerator keeps food bought at the market; the owner or tenant puts it in and everybody who lives there eats from it.
CREATE TABLE IF NOT EXISTS property_fridge (
    property_id text NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    sku text NOT NULL,
    quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
    PRIMARY KEY (property_id,sku)
);
