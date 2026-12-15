-- §32: where a personal vehicle stands and which way it faces; it is still there after a restart.
ALTER TABLE owned_vehicles ADD COLUMN IF NOT EXISTS park_zone text, ADD COLUMN IF NOT EXISTS park_x real,
  ADD COLUMN IF NOT EXISTS park_z real, ADD COLUMN IF NOT EXISTS park_h real;
