import pg from 'pg';

export async function connect() {
  let db;
  if (process.env.DATABASE_URL) {
    db = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 4000 });
    db.on('error', error => console.error('Idle database connection failed', error.message));
  } else {
    if (process.env.NODE_ENV === 'production') throw new Error('DATABASE_URL is required');
    const { PGlite } = await import('@electric-sql/pglite');
    db = new PGlite(process.env.LOCAL_DB_PATH || './.data');
  }
  await db.query(`CREATE TABLE IF NOT EXISTS menu_overrides (
    id TEXT PRIMARY KEY, price INTEGER NOT NULL CHECK (price BETWEEN 1 AND 9999), available BOOLEAN NOT NULL
  )`);
  await db.query(`CREATE TABLE IF NOT EXISTS kitchen_dishes (
    id TEXT PRIMARY KEY, name_key TEXT NOT NULL UNIQUE, dish JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await db.query(`CREATE TABLE IF NOT EXISTS kitchen_delivery (
    singleton BOOLEAN PRIMARY KEY CHECK (singleton), settings JSONB NOT NULL
  )`);
  await db.query(`CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY, customer TEXT NOT NULL, request_id UUID NOT NULL, area TEXT NOT NULL,
    recipient TEXT NOT NULL, address TEXT NOT NULL, items JSONB NOT NULL, subtotal INTEGER NOT NULL,
    fee INTEGER NOT NULL, total INTEGER NOT NULL, eta INTEGER NOT NULL,
    status INTEGER NOT NULL DEFAULT 0 CHECK (status BETWEEN 0 AND 4),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (customer, request_id)
  )`);
  await db.query('CREATE INDEX IF NOT EXISTS orders_customer_created_idx ON orders(customer, created_at DESC)');
  return db;
}
