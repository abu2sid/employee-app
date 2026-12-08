PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS employee (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name    TEXT NOT NULL CHECK (length(trim(first_name)) BETWEEN 1 AND 50),
  last_name     TEXT NOT NULL CHECK (length(trim(last_name)) BETWEEN 1 AND 50),
  date_of_birth TEXT NOT NULL CHECK (date(date_of_birth) IS date_of_birth),
  department    TEXT NOT NULL CHECK (department IN ('Engineering','Finance','Human Resources','Marketing','Operations','Sales')),
  salary        NUMERIC NOT NULL CHECK (typeof(salary) IN ('integer','real') AND salary >= 0),
  manager_id    INTEGER REFERENCES employee(id) ON DELETE RESTRICT,
  CHECK (manager_id IS NULL OR manager_id <> id)
);

CREATE INDEX IF NOT EXISTS idx_employee_manager ON employee(manager_id);

-- Profile photos live in their own table so adding them needs no migration of
-- `employee`. One row per employee; `version` bumps on every upload so the
-- browser can cache the image yet still pick up a replacement.
CREATE TABLE IF NOT EXISTS employee_photo (
  employee_id  INTEGER PRIMARY KEY REFERENCES employee(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg','image/png','image/webp')),
  data         BLOB NOT NULL CHECK (length(data) BETWEEN 1 AND 2097152),
  version      INTEGER NOT NULL DEFAULT 1
);
