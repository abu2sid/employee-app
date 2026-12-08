const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../server/db');
const { createApp } = require('../server/app');

let db, server, base;
before(async () => {
  db = openDb(':memory:');
  server = createApp(db);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/api/employees`;
});
after(() => server.close());

const valid = { firstName: 'Asha', lastName: 'Rao', dateOfBirth: '1990-05-14', department: 'Engineering', salary: '100000', managerId: '' };
const call = async (method, path = '', body) => {
  const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
};

test('creates employees, with and without a manager', async () => {
  const boss = await call('POST', '', valid);
  assert.equal(boss.status, 201);
  assert.equal(boss.body.managerId, null);
  const report = await call('POST', '', { ...valid, firstName: 'Ravi', managerId: boss.body.id });
  assert.equal(report.body.managerName, 'Asha Rao');
  assert.equal((await call('GET')).body.length, 2);
});

test('rejects missing required fields', async () => {
  const res = await call('POST', '', {});
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(res.body.errors).sort(), ['dateOfBirth', 'department', 'firstName', 'lastName', 'salary']);
});

test('rejects bad values', async () => {
  for (const [key, value] of [['dateOfBirth', '1990-02-30'], ['dateOfBirth', '2999-01-01'], ['department', 'Magic'], ['salary', '-1'], ['salary', 'abc'], ['managerId', 999]]) {
    const res = await call('POST', '', { ...valid, [key]: value });
    assert.equal(res.status, 400, `${key}=${value}`);
    assert.ok(res.body.errors[key]);
  }
});

test('updates; blocks self-management and indirect cycles', async () => {
  const third = await call('POST', '', { ...valid, managerId: 2 });
  assert.equal((await call('PUT', '/1', { ...valid, managerId: 1 })).status, 400);
  assert.equal((await call('PUT', '/1', { ...valid, managerId: third.body.id })).status, 400);
  const ok = await call('PUT', '/1', { ...valid, salary: '125000.50' });
  assert.equal(ok.body.salary, 125000.5);
});

test('returns 404 for an unknown employee', async () => {
  assert.equal((await call('GET', '/999')).status, 404);
  assert.equal((await call('PUT', '/999', valid)).status, 404);
});

test('database enforces the self-referencing foreign key', () => {
  assert.throws(() => db.prepare('UPDATE employee SET manager_id = 999 WHERE id = 1').run(), /FOREIGN KEY/);
});

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
const putPhoto = (id, body, type = 'image/png') =>
  fetch(`${base}/${id}/photo`, { method: 'PUT', headers: { 'Content-Type': type }, body });

test('uploads, serves and replaces a profile photo', async () => {
  assert.equal((await fetch(`${base}/1/photo`)).status, 404);
  assert.equal((await call('GET', '/1')).body.photoVersion, null);

  const first = await putPhoto(1, PNG);
  assert.equal(first.status, 200);
  assert.equal((await first.json()).photoVersion, 1);

  const res = await fetch(`${base}/1/photo`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), PNG);

  assert.equal((await (await putPhoto(1, PNG)).json()).photoVersion, 2);
  assert.equal((await call('GET')).body[0].photoVersion, 2);
});

test('rejects bad photo uploads', async () => {
  assert.equal((await putPhoto(1, 'hello', 'text/plain')).status, 415);
  assert.equal((await putPhoto(1, 'not really a png')).status, 400);
  assert.equal((await putPhoto(1, Buffer.alloc(0))).status, 400);
  assert.equal((await putPhoto(1, Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]))).status, 413);
  assert.equal((await putPhoto(999, PNG)).status, 404);
});
