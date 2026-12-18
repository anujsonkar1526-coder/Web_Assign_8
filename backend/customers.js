import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const tokenHash = token => createHash('sha256').update(token).digest('hex');
const dummySalt = randomBytes(16).toString('hex');
const lifetime = 30 * 24 * 60 * 60 * 1000;

export async function initCustomers(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    salt TEXT NOT NULL, password_hash TEXT NOT NULL
  )`);
  await db.query(`CREATE TABLE IF NOT EXISTS customer_sessions (
    token_hash TEXT PRIMARY KEY, customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
  )`);
  await db.query('CREATE INDEX IF NOT EXISTS customer_sessions_expiry_idx ON customer_sessions(expires_at)');
  await db.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_location JSONB');
}

function profile(row) { return { id: row.id, name: row.name, email: row.email }; }

async function openSession(db, row) {
  const token = randomBytes(32).toString('hex');
  await db.query('DELETE FROM customer_sessions WHERE expires_at <= now()');
  await db.query('INSERT INTO customer_sessions VALUES ($1,$2,$3)', [tokenHash(token), row.id, new Date(Date.now() + lifetime)]);
  return { token, customer: profile(row) };
}

export async function registerCustomer(db, { email, name, password }) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password, salt, 64);
  const { rows: [row] } = await db.query(`INSERT INTO customers VALUES ($1,$2,$3,$4,$5)
    ON CONFLICT (email) DO NOTHING RETURNING id, name, email`, [randomUUID(), email, name, salt, hash.toString('hex')]);
  return row ? openSession(db, row) : null;
}

export async function loginCustomer(db, { email, password }) {
  const { rows: [row] } = await db.query('SELECT * FROM customers WHERE email = $1', [email]);
  const hash = await derive(password, row?.salt || dummySalt, 64);
  return row && timingSafeEqual(hash, Buffer.from(row.password_hash, 'hex')) ? openSession(db, row) : null;
}

export async function getCustomer(db, token) {
  if (!/^[a-f\d]{64}$/.test(token)) return null;
  const { rows: [row] } = await db.query(`SELECT c.id, c.name, c.email FROM customer_sessions s
    JOIN customers c ON c.id = s.customer_id WHERE s.token_hash = $1 AND s.expires_at > now()`, [tokenHash(token)]);
  return row || null;
}

export async function logoutCustomer(db, token) {
  if (/^[a-f\d]{64}$/.test(token)) await db.query('DELETE FROM customer_sessions WHERE token_hash = $1', [tokenHash(token)]);
}
