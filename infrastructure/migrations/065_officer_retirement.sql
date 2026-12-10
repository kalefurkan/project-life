-- §26: officers who retired keep the title "Emekli subay" and its civilian door, even after returning to work.
ALTER TABLE characters ADD COLUMN officer_retired_at timestamptz;
