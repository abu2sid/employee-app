const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DEPARTMENTS, validate } = require('./validate');

const SELECT = `
  SELECT e.id, e.first_name AS firstName, e.last_name AS lastName,
         e.date_of_birth AS dateOfBirth, e.department, e.salary,
         e.manager_id AS managerId,
         m.first_name || ' ' || m.last_name AS managerName,
         (SELECT p.version FROM employee_photo p WHERE p.employee_id = e.id) AS photoVersion
  FROM employee e LEFT JOIN employee m ON m.id = e.manager_id`;

// Keep the limit in sync with client/src/api.js and the CHECK in db/schema.sql
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/bundle.js': ['bundle.js', 'text/javascript'],
  '/styles.css': ['styles.css', 'text/css'],
};

const send = (res, status, data) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
};

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10_000) throw Object.assign(new Error('Payload too large'), { status: 413 });
  }
  try {
    const body = JSON.parse(raw);
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch { /* handled below */ }
  throw Object.assign(new Error('Invalid JSON body'), { status: 400 });
}

// Reads the raw request body as bytes, refusing anything over `limit`
async function readBytes(req, limit) {
  const tooLarge = () => Object.assign(new Error('Image must be 2 MB or smaller'), { status: 413 });
  if (Number(req.headers['content-length']) > limit) throw tooLarge();
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw tooLarge();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Identifies an image by its first bytes, so a renamed file or a lying
// Content-Type header cannot sneak in something that is not an image.
function sniffImage(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return 'image/png';
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP')
    return 'image/webp';
  return null;
}

// True if making managerId the manager of id would create a loop (A -> B -> A)
function createsCycle(db, id, managerId) {
  return !!db.prepare(`
    WITH RECURSIVE chain(id) AS (
      SELECT ?
      UNION
      SELECT e.manager_id FROM employee e JOIN chain c ON e.id = c.id
      WHERE e.manager_id IS NOT NULL
    )
    SELECT 1 FROM chain WHERE id = ?`).get(managerId, id);
}

function createApp(db) {
  const find = (id) => db.prepare(`${SELECT} WHERE e.id = ?`).get(id);

  function save(res, body, id) {
    const { errors, employee: e } = validate(body);
    if (e.managerId && !errors.managerId) {
      if (!find(e.managerId)) errors.managerId = 'Manager does not exist';
      else if (id && createsCycle(db, id, e.managerId))
        errors.managerId = 'This choice creates a circular reporting line';
    }
    if (Object.keys(errors).length) return send(res, 400, { errors });

    const values = [e.firstName, e.lastName, e.dateOfBirth, e.department, e.salary, e.managerId];
    if (id) {
      db.prepare(`UPDATE employee SET first_name=?, last_name=?, date_of_birth=?,
        department=?, salary=?, manager_id=? WHERE id=?`).run(...values, id);
      return send(res, 200, find(id));
    }
    const result = db.prepare(`INSERT INTO employee
      (first_name, last_name, date_of_birth, department, salary, manager_id)
      VALUES (?,?,?,?,?,?)`).run(...values);
    return send(res, 201, find(result.lastInsertRowid));
  }

  async function handlePhoto(req, res, id) {
    if (req.method === 'GET') {
      const row = db.prepare('SELECT content_type AS contentType, data FROM employee_photo WHERE employee_id = ?').get(id);
      if (!row) return send(res, 404, { message: 'Photo not found' });
      res.writeHead(200, {
        'Content-Type': row.contentType,
        'Content-Length': row.data.length,
        'Cache-Control': 'private, max-age=86400', // the client adds ?v=<version>, so a new upload busts it
        'X-Content-Type-Options': 'nosniff',
      });
      return res.end(row.data);
    }
    if (req.method === 'PUT') {
      const declared = String(req.headers['content-type']).split(';')[0].trim();
      if (!PHOTO_TYPES.includes(declared))
        return send(res, 415, { message: 'Photo must be a JPEG, PNG or WebP image' });
      if (!find(id)) return send(res, 404, { message: 'Employee not found' });
      const data = await readBytes(req, PHOTO_MAX_BYTES);
      if (sniffImage(data) !== declared)
        return send(res, 400, { message: 'File content does not match its image type' });
      db.prepare(`INSERT INTO employee_photo (employee_id, content_type, data) VALUES (?,?,?)
        ON CONFLICT(employee_id) DO UPDATE SET content_type = excluded.content_type,
          data = excluded.data, version = version + 1`).run(id, declared, data);
      return send(res, 200, find(id));
    }
    return send(res, 404, { message: 'Not found' });
  }

  return http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost');

      if (req.method === 'GET' && STATIC[pathname]) {
        const [file, type] = STATIC[pathname];
        res.writeHead(200, { 'Content-Type': type });
        return res.end(fs.readFileSync(path.join(__dirname, '../public', file)));
      }
      if (req.method === 'GET' && pathname === '/api/departments') return send(res, 200, DEPARTMENTS);

      // Photos are raw image bytes, so this route comes before the JSON-only check below
      const photo = pathname.match(/^\/api\/employees\/(\d+)\/photo$/);
      if (photo) return await handlePhoto(req, res, Number(photo[1]));

      const isWrite = req.method === 'POST' || req.method === 'PUT';
      if (isWrite && !String(req.headers['content-type']).startsWith('application/json'))
        return send(res, 415, { message: 'Content-Type must be application/json' });

      if (pathname === '/api/employees') {
        if (req.method === 'GET') return send(res, 200, db.prepare(`${SELECT} ORDER BY e.id`).all());
        if (req.method === 'POST') return save(res, await readJson(req));
      }
      const match = pathname.match(/^\/api\/employees\/(\d+)$/);
      if (match) {
        const id = Number(match[1]);
        if (req.method === 'GET' || req.method === 'PUT') {
          const body = req.method === 'PUT' ? await readJson(req) : null;
          const current = find(id);
          if (!current) return send(res, 404, { message: 'Employee not found' });
          return body ? save(res, body, id) : send(res, 200, current);
        }
      }
      send(res, 404, { message: 'Not found' });
    } catch (err) {
      if (!err.status) console.error(err);
      send(res, err.status || 500, { message: err.status ? err.message : 'Something went wrong' });
    }
  });
}
module.exports = { createApp };
