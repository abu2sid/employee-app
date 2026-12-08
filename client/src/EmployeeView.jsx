import { useEffect, useState } from 'react';
import { api } from './api';
import Avatar from './Avatar';

export default function EmployeeView({ id }) {
  const [employee, setEmployee] = useState(null);
  const [failure, setFailure] = useState('');

  useEffect(() => {
    api(`/api/employees/${id}`).then(setEmployee).catch((err) => setFailure(err.message));
  }, [id]);

  if (failure) return <p className="error">{failure}</p>;
  if (!employee) return <p>Loading…</p>;

  const items = [
    ['First Name', employee.firstName],
    ['Last Name', employee.lastName],
    ['Date of Birth', employee.dateOfBirth],
    ['Department', employee.department],
    ['Salary', employee.salary.toLocaleString()],
    ['Manager', employee.managerName ?? '—'],
  ];

  return (
    <>
      <h1>Employee Details</h1>
      <Avatar employee={employee} size={120} />
      <dl>{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p><a href={`#/edit/${id}`}>Edit</a> <a href="#/employees">Back to listing</a></p>
    </>
  );
}
