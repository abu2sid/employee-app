const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DEPARTMENTS, validate } = require('./validate');

const SELECT = `
  SELECT e.id, e.first_name AS firstName, e.last_name AS lastName,
         e.date_of_birth AS dateOfBirth, e.department, e.salary,
         e.manager_id AS managerId,
         m.first_name || ' ' || m.last_name AS managerName
  FROM employee e LEFT JOIN employee m ON m.id = e.manager_id`;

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

  return http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost');

      if (req.method === 'GET' && STATIC[pathname]) {
        const [file, type] = STATIC[pathname];
        res.writeHead(200, { 'Content-Type': type });
        return res.end(fs.readFileSync(path.join(__dirname, '../public', file)));
      }
      if (req.method === 'GET' && pathname === '/api/departments') return send(res, 200, DEPARTMENTS);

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
