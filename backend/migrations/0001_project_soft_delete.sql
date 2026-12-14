-- Soft delete for projects (data retained, hidden from users)
ALTER TABLE projects ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS projects_deleted_at_idx ON projects(deleted_at);
