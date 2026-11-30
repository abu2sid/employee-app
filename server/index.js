const path = require('node:path');
const { openDb } = require('./db');
const { createApp } = require('./app');

const port = process.env.PORT || 3000;
const db = openDb(process.env.DB_FILE || path.join(__dirname, '../db/employees.db'));
createApp(db).listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${port}`));
