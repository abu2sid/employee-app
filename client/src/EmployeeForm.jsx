import { useEffect, useState } from 'react';
import { api } from './api';

const EMPTY = { firstName: '', lastName: '', dateOfBirth: '', department: '', salary: '', managerId: '' };

export default function EmployeeForm({ id }) {
  const [form, setForm] = useState(EMPTY);
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      api('/api/departments'),
      api('/api/employees'),
      id ? api(`/api/employees/${id}`) : null,
    ])
      .then(([deps, emps, current]) => {
        setDepartments(deps);
        setEmployees(emps);
        if (current) {
          const next = {};
          for (const key of Object.keys(EMPTY)) next[key] = String(current[key] ?? '');
          setForm(next);
        }
        setLoading(false);
      })
      .catch((err) => setFailure(err.message));
  }, [id]);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setFailure('');
    try {
      await api(id ? `/api/employees/${id}` : '/api/employees', id ? 'PUT' : 'POST', form);
      window.location.hash = '#/employees';
    } catch (err) {
      if (err.errors) setErrors(err.errors);
      else setFailure(err.message);
      setSaving(false);
    }
  }

  if (loading) return <p className={failure ? 'error' : ''}>{failure || 'Loading…'}</p>;

  const field = (name, label, control, required = true) => (
    <div className="field">
      <label htmlFor={name}>{label}{required && ' *'}</label>
      {control}
      {errors[name] && <span className="error">{errors[name]}</span>}
    </div>
  );
  const props = (name) => ({ id: name, name, value: form[name], onChange: change });

  return (
    <>
      <h1>{id ? 'Edit Employee' : 'Add Employee'}</h1>
      {failure && <p className="error">{failure}</p>}
      <form onSubmit={submit} noValidate>
        {field('firstName', 'First Name', <input {...props('firstName')} maxLength="50" />)}
        {field('lastName', 'Last Name', <input {...props('lastName')} maxLength="50" />)}
        {field('dateOfBirth', 'Date of Birth', <input type="date" min="1900-01-01" {...props('dateOfBirth')} />)}
        {field('department', 'Department', (
          <select {...props('department')}>
            <option value="">Select department</option>
            {departments.map((d) => <option key={d}>{d}</option>)}
          </select>
        ))}
        {field('salary', 'Salary', <input inputMode="decimal" {...props('salary')} />)}
        {field('managerId', 'Manager', (
          <select {...props('managerId')}>
            <option value="">No manager</option>
            {employees.filter((m) => String(m.id) !== id).map((m) => (
              <option key={m.id} value={m.id}>{m.firstName} {m.lastName} (#{m.id})</option>
            ))}
          </select>
        ), false)}
        <button disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
      </form>
    </>
  );
}
