-- §31: sitting on a chair or a sofa is a short need activity.
ALTER TABLE need_activities DROP CONSTRAINT IF EXISTS need_activities_kind_check;
ALTER TABLE need_activities ADD CONSTRAINT need_activities_kind_check CHECK (kind IN ('sleep','shower','sport','social','rest','sit'));
