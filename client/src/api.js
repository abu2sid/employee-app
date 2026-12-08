export async function api(url, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.message || 'Request failed'), { errors: data.errors });
  return data;
}

// Keep these in sync with PHOTO_TYPES / PHOTO_MAX_BYTES in server/app.js
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

// URL of an employee's photo, or null if they have none. The version in the
// query string changes on every upload, so a replaced photo is never stale.
export const photoUrl = (employee) =>
  employee.photoVersion ? `/api/employees/${employee.id}/photo?v=${employee.photoVersion}` : null;

// Sends the image as raw bytes (no multipart parsing needed on the server)
export async function uploadPhoto(id, file) {
  const res = await fetch(`/api/employees/${id}/photo`, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Photo upload failed');
  return data;
}
