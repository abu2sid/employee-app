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
