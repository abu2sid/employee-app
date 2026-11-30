// Must match the CHECK constraint in db/schema.sql
const DEPARTMENTS = ['Engineering', 'Finance', 'Human Resources', 'Marketing', 'Operations', 'Sales'];

const text = (v) => (typeof v === 'string' ? v.trim() : '');

function isPastDate(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) && v >= '1900-01-01' && d < new Date();
}

function validate(body) {
  const errors = {};
  const e = {
    firstName: text(body.firstName),
    lastName: text(body.lastName),
    dateOfBirth: text(body.dateOfBirth),
    department: text(body.department),
    salary: null,
    managerId: null,
  };
  for (const [key, label] of [['firstName', 'First name'], ['lastName', 'Last name']]) {
    if (!e[key]) errors[key] = `${label} is required`;
    else if (e[key].length > 50) errors[key] = `${label} must be 50 characters or fewer`;
  }
  if (!e.dateOfBirth) errors.dateOfBirth = 'Date of birth is required';
  else if (!isPastDate(e.dateOfBirth)) errors.dateOfBirth = 'Enter a valid past date (1900 or later)';

  if (!DEPARTMENTS.includes(e.department)) errors.department = 'Select a department';

  const rawSalary = String(body.salary ?? '').trim();
  if (!rawSalary) errors.salary = 'Salary is required';
  else if (!/^\d+(\.\d{1,2})?$/.test(rawSalary) || Number(rawSalary) > 1e12)
    errors.salary = 'Enter a non-negative number with up to 2 decimals';
  else e.salary = Number(rawSalary);

  const rawManager = body.managerId;
  if (rawManager !== undefined && rawManager !== null && rawManager !== '') {
    const id = Number(rawManager);
    if (!Number.isSafeInteger(id) || id < 1) errors.managerId = 'Invalid manager';
    else e.managerId = id;
  }
  return { errors, employee: e };
}
module.exports = { DEPARTMENTS, validate };
