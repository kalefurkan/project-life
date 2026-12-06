BEGIN;

UPDATE parties AS p
SET name=names.new_name
FROM (VALUES
  ('Çınar Birliği','Ardıçova Çınar Birliği'),
  ('Ihlamur Hareketi','Ardıçova Ihlamur Hareketi'),
  ('Ortak Kent','Ardıçova Kent Birliği'),
  ('Yeşil Meydan','Ardıçova Yeşil Meydan'),
  ('Yarın İçin','Ardıçova Yarın Hareketi'),
  ('Kıyı Birliği','Ardıçova Kıyı Birliği'),
  ('Kent Forumu','Ardıçova Kent Forumu'),
  ('Komşuluk Hareketi','Ardıçova Komşuluk Hareketi'),
  ('Yeni Mahalle','Ardıçova Mahalle Birliği'),
  ('Birlikte Ardıçova','Ardıçova Ortak Girişimi'),
  ('Ortak Gelecek','Ardıçova Gelecek Forumu')
) AS names(old_name,new_name)
WHERE p.name=names.old_name;

ALTER TABLE parties ADD CONSTRAINT parties_fictional_name_check CHECK (name IN (
  'Ardıçova Çınar Birliği',
  'Ardıçova Dayanışması',
  'Ardıçova Ihlamur Hareketi',
  'Ardıçova Kent Birliği',
  'Ardıçova Yeşil Meydan',
  'Ardıçova Yarın Hareketi',
  'Ardıçova Kıyı Birliği',
  'Ardıçova Kent Forumu',
  'Ardıçova Komşuluk Hareketi',
  'Ardıçova Mahalle Birliği',
  'Ardıçova Ortak Girişimi',
  'Ardıçova Gelecek Forumu'
));

COMMIT;
