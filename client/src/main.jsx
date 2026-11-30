import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import EmployeeForm from './EmployeeForm';
import EmployeeList from './EmployeeList';
import EmployeeView from './EmployeeView';

// Small hash router: #/add, #/employees, #/view/:id, #/edit/:id
function App() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const [, page = 'employees', id] = hash.split('/');
  let content = <EmployeeList />;
  if (page === 'add') content = <EmployeeForm key="add" />;
  if (page === 'edit' && id) content = <EmployeeForm key={id} id={id} />;
  if (page === 'view' && id) content = <EmployeeView key={id} id={id} />;

  return (
    <>
      <nav>
        <a href="#/add" className={page === 'add' ? 'active' : ''}>Add Employee</a>
        <a href="#/employees" className={page === 'employees' ? 'active' : ''}>Employee Listing</a>
      </nav>
      <main>{content}</main>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
