# Employee Management

React frontend, Node.js REST API, SQLite database.

## Run
Needs Node.js 22.13 or later. No `npm install` is needed to run or test:
the server uses only built-ins and `public/bundle.js` is already built.

    npm start      # http://localhost:3000
    npm test       # API and database tests

After editing `client/src`: `npm install && npm run build`.

## API
| Method | Path                 | Purpose              |
|--------|----------------------|----------------------|
| GET    | /api/departments     | Fixed department list |
| GET    | /api/employees       | Listing and Manager dropdown |
| GET    | /api/employees/:id   | View, load for Edit  |
| POST   | /api/employees       | Add                  |
| PUT    | /api/employees/:id   | Edit                 |
| GET    | /api/employees/:id/photo | Profile photo (image bytes) |
| PUT    | /api/employees/:id/photo | Upload or replace the photo |

## Design notes
- `employee.manager_id` references `employee.id`; it is nullable.
- Self-management is blocked by a CHECK constraint and the API. Longer loops
  (A -> B -> A) are blocked by the API only, using a recursive query.
- Validation runs in the API, and the main rules are repeated as table constraints.
- Departments are defined in `server/validate.js` and `db/schema.sql`; change both.
  An existing database needs a migration to pick up a new constraint.
- Salary is limited to 2 decimals by the API and stored as SQLite NUMERIC.
  For exact money arithmetic, store minor units as integers.
- Profile photos are stored in a separate `employee_photo` table (BLOB, one row
  per employee), so existing databases pick it up with no migration. The upload
  is the raw image as the request body (JPEG, PNG or WebP, max 2 MB). The server
  checks the file's first bytes, not just its Content-Type, and rejects SVG.
  Employee responses carry `photoVersion` (null when there is no photo); the UI
  puts it in the image URL so a replaced photo is never served from cache.
  The 2 MB limit appears in `server/app.js`, `client/src/api.js` and `db/schema.sql`.
- Not included: delete, authentication, pagination (not in the spec).
  Add authentication before exposing salary data beyond localhost.
