INSERT INTO world_zones (id, display_name) VALUES ('district', 'Çınar Mahallesi') ON CONFLICT DO NOTHING;
INSERT INTO world_zones (id, display_name, parent_id) VALUES ('market', 'Çınar Market', 'district') ON CONFLICT DO NOTHING;
