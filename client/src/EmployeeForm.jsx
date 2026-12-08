import { useEffect, useState } from 'react';
import { api, uploadPhoto, photoUrl, PHOTO_TYPES, PHOTO_MAX_BYTES } from './api';
import {getEligibleManagers} from '../helper';

const EMPTY = { firstName: '', lastName: '', dateOfBirth: '', department: '', salary: '', managerId: '' };

export default function EmployeeForm({ id }) {
  const [form, setForm] = useState(EMPTY);
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [photo, setPhoto] = useState(null); // File chosen but not uploaded yet
  const [preview, setPreview] = useState('');
  const [currentPhoto, setCurrentPhoto] = useState(''); // URL of the saved photo, when editing
  const [savedId, setSavedId] = useState(null); // set once the employee exists, so a retry updates instead of duplicating

  // Local preview of the chosen file; the object URL is released when it changes
  useEffect(() => {
    if (!photo) return setPreview('');
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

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
          setCurrentPhoto(photoUrl(current) ?? '');
        }
        setLoading(false);
      })
      .catch((err) => setFailure(err.message));
  }, [id]);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Checks the file in the browser first, so obvious mistakes fail before any upload
  function pickPhoto(e) {
    const file = e.target.files[0] ?? null;
    const problem = file && (!PHOTO_TYPES.includes(file.type) ? 'Choose a JPEG, PNG or WebP image'
      : file.size > PHOTO_MAX_BYTES ? 'Image must be 2 MB or smaller' : '');
    if (problem) e.target.value = '';
    setPhoto(problem ? null : file);
    setErrors((prev) => ({ ...prev, photo: problem || undefined }));
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setFailure('');

    // Step 1: save the employee's details (create, or update if it already exists)
    let employeeId = id ?? savedId;
    try {
      const saved = await api(employeeId ? `/api/employees/${employeeId}` : '/api/employees', employeeId ? 'PUT' : 'POST', form);
      employeeId = saved.id;
      setSavedId(saved.id);
    } catch (err) {
      if (err.errors) setErrors(err.errors);
      else setFailure(err.message);
      setSaving(false);
      return;
    }

    // Step 2: upload the photo, which needs the employee's id (new employees only get one in step 1)
    if (photo) {
      try {
        await uploadPhoto(employeeId, photo);
      } catch (err) {
        setFailure(`Employee saved, but the photo upload failed: ${err.message}`);
        setSaving(false);
        return;
      }
    }
    window.location.hash = '#/employees';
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
  const editingId = id ? Number(id) : undefined;
  const eligibleManagers = getEligibleManagers(employees, editingId);

  const today = new Date();
const maxDobDate = new Date(
  today.getFullYear() - 18,
  today.getMonth(),
  today.getDate()
);
const maxDob = maxDobDate.toISOString().split('T')[0];

  return (
    <>
      <h1>{id ? 'Edit Employee' : 'Add Employee'}</h1>
      {failure && <p className="error">{failure}</p>}
      <form onSubmit={submit} noValidate>
    {field('firstName', 'First Name', <input {...props('firstName')} maxLength="50" />)}
    {field('lastName', 'Last Name', <input {...props('lastName')} maxLength="50" />)}
    {field('dateOfBirth', 'Date of Birth', <input type="date" min="1900-01-01" max={maxDob} {...props('dateOfBirth')} />)}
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
        {eligibleManagers.map((m) => (
          <option key={m.id} value={m.id}>{m.firstName} {m.lastName} (#{m.id})</option>
        ))}
      </select>
    ), false)}
    {field('photo', 'Profile Photo', (
      <>
        {(preview || currentPhoto) && (
          <img className="avatar" src={preview || currentPhoto} width="96" height="96" alt="Profile preview" />
        )}
        <input id="photo" type="file" accept={PHOTO_TYPES.join(',')} onChange={pickPhoto} />
      </>
    ), false)}
    <button disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
  </form>
    </>
  );
}
