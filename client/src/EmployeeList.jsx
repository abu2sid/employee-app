import { useEffect, useState } from 'react';
import { api } from './api';
import Avatar from './Avatar';

export default function EmployeeList() {
  const [rows, setRows] = useState(null);
  const [failure, setFailure] = useState('');

  useEffect(() => {
    api('/api/employees').then(setRows).catch((err) => setFailure(err.message));
  }, []);

  if (failure) return <p className="error">{failure}</p>;
  if (!rows) return <p>Loading…</p>;

  return (
    <>
      <h1>Employee Listing</h1>
      {rows.length === 0 ? <p>No employees yet. <a href="#/add">Add the first one.</a></p> : (
        <div className="grid">
          <table>
            <thead>
              <tr>
                {['Photo', 'First Name', 'Last Name', 'Date of Birth', 'Department', 'Salary', 'Manager', 'Actions']
                  .map((h) => <th key={h}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><Avatar employee={r} /></td>
                  <td>{r.firstName}</td>
                  <td>{r.lastName}</td>
                  <td>{r.dateOfBirth}</td>
                  <td>{r.department}</td>
                  <td>{r.salary.toLocaleString()}</td>
                  <td>{r.managerName ?? '—'}</td>
                  <td><a href={`#/view/${r.id}`}>View</a> <a href={`#/edit/${r.id}`}>Edit</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
