import { photoUrl } from './api';

// Round profile picture, or the employee's initials when there is no photo
export default function Avatar({ employee, size = 40 }) {
  const url = photoUrl(employee);
  if (url) return <img className="avatar" src={url} width={size} height={size} alt="" loading="lazy" />;
  const initials = `${employee.firstName[0] ?? ''}${employee.lastName[0] ?? ''}`.toUpperCase();
  return (
    <span className="avatar avatar-initials" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">
      {initials}
    </span>
  );
}
