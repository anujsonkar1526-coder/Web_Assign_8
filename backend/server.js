import { createServer } from 'node:http';
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { connect } from './db.js';
import { areas, categories, menu, delay, steps } from './menu.js';
import { recommend } from './finder.js';
import { states, deliveryAddress } from './india.js';
import { initCustomers, registerCustomer, loginCustomer, getCustomer, logoutCustomer } from './customers.js';
import { createDish, deliverySettings, dishExists, distanceKm, getCatalogue, getDelivery, newDish, saveDelivery } from './kitchen.js';
import { createCoupon, getCharges, getCoupons, initPricing, normalizeCode, priceOrder, saveCharges, setCouponActive, validCharges, validCode, validCoupon, validItems } from './pricing.js';

const production = process.env.NODE_ENV === 'production';
const adminEmail = (process.env.ADMIN_EMAIL || (production ? '' : 'admin@zing.local')).toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD || (production ? '' : 'zing-kitchen-demo');
const signingKey = process.env.SESSION_SECRET || (production ? '' : randomBytes(32).toString('hex'));
const origins = (process.env.FRONTEND_ORIGIN || (production ? '' : 'http://localhost:5173,http://127.0.0.1:5173')).split(',').map(value => value.trim()).filter(Boolean);
if (production && (!adminEmail || adminPassword.length < 12 || signingKey.length < 32 || !origins.length)) {
  throw new Error('Set ADMIN_EMAIL, ADMIN_PASSWORD (12+ characters), SESSION_SECRET and FRONTEND_ORIGIN');
}
const db = await connect();
await initCustomers(db);
await initPricing(db);
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const randomToken = /^[a-f\d]{64}$/;
const digest = input => createHash('sha256').update(input).digest('hex');
const equal = (a, b) => timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)));
const sign = value => createHmac('sha256', signingKey).update(value).digest('hex');
const rate = new Map();
const RATE_WINDOW = 15 * 60 * 1000;

function limit(req, group, max) {
  const ip = production ? req.headers['x-forwarded-for']?.split(',').at(-1)?.trim() : req.socket.remoteAddress;
  const key = group + ':' + (ip || req.socket.remoteAddress);
  const now = Date.now();
  if (rate.size >= 1000) for (const [old, record] of rate) if (record.until < now) rate.delete(old);
  if (rate.size >= 10000 && !rate.has(key)) throw new HttpError(429, 'Please try again later.');
  let record = rate.get(key);
  if (!record || record.until < now) record = { count: 0, until: now + RATE_WINDOW };
  rate.set(key, record);
  if (++record.count > max) throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.');
}

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function requireValue(valid, message) { if (!valid) throw new HttpError(400, message); }
function requireAdmin(req) {
  const [expires, signature] = (req.headers.authorization || '').replace(/^Bearer /, '').split('.');
  if (!signature || !/^\d+$/.test(expires) || Number(expires) <= Date.now() || !equal(signature, sign(expires))) {
    throw new HttpError(401, 'Sign in to access the kitchen.');
  }
}
function customerId(req) {
  const token = req.headers['x-customer-token'] || '';
  requireValue(randomToken.test(token), 'A customer session is required.');
  return digest(token);
}
async function body(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, 'Send a JSON request.');
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16384) throw new HttpError(413, 'Request is too large.');
    chunks.push(chunk);
  }
  let data;
  try { data = JSON.parse(Buffer.concat(chunks).toString()); } catch { throw new HttpError(400, 'Invalid JSON.'); }
  requireValue(data && typeof data === 'object' && !Array.isArray(data), 'Invalid request.');
  return data;
}
const orderFields = 'id, area, recipient, address, delivery_location, items, subtotal, fee, packing_fee, discount, coupon_code, total, eta, status, created_at';
const accountToken = req => req.headers['x-account-token'] || '';

async function requireCustomer(req) {
  const account = await getCustomer(db, accountToken(req));
  if (!account) throw new HttpError(401, 'Sign in to your customer account.');
  return account;
}

async function route(req, path) {
  const { method } = req;
  if (method === 'GET' && path === '/api/health') {
    await db.query('SELECT 1');
    return { status: 'ok' };
  }
  if (method === 'GET' && path === '/api/menu') {
    const [dishes, delivery, charges, coupons] = await Promise.all([getCatalogue(db), getDelivery(db), getCharges(db), getCoupons(db)]);
    return { menu: dishes, delivery, charges, coupons, menuPhotos: menu.map(({ id, name }) => ({ id, name })), areas, categories, steps, states, delays: Object.fromEntries(areas.map(area => [area, delay(area)])) };
  }
  if (method === 'POST' && ['/api/customer/register', '/api/customer/login'].includes(path)) {
    limit(req, 'customer-login', 24);
    const data = await body(req);
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    const { password } = data;
    requireValue(email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
      typeof password === 'string' && password.length >= 8 && password.length <= 128, 'Enter a valid email and a password of 8–128 characters.');
    if (path.endsWith('/register')) {
      const name = typeof data.name === 'string' ? data.name.trim() : '';
      requireValue(name.length >= 2 && name.length <= 80, 'Enter your full name.');
      const session = await registerCustomer(db, { email, name, password });
      if (!session) throw new HttpError(409, 'This email already has a Zing account. Sign in to continue.');
      return session;
    }
    const session = await loginCustomer(db, { email, password });
    if (!session) throw new HttpError(401, 'Email or password is incorrect.');
    return session;
  }
  if (path === '/api/customer/me' && method === 'GET') return requireCustomer(req);
  if (path === '/api/customer/logout' && method === 'POST') {
    await logoutCustomer(db, accountToken(req));
    return { ok: true };
  }
  if (method === 'POST' && path === '/api/recommend') {
    limit(req, 'recommend', 90);
    const { query, area } = await body(req);
    requireValue(typeof query === 'string' && query.trim() && query.length <= 240 && (area === undefined || areas.includes(area)), 'Enter a craving to find dishes.');
    return recommend(query, area, (await getCatalogue(db)).filter(dish => dish.available));
  }
  if (method === 'POST' && path === '/api/quote') {
    limit(req, 'quotes', 360);
    const { items, couponCode } = await body(req);
    const code = normalizeCode(couponCode);
    requireValue(validItems(items), 'Check your bag quantities.');
    requireValue(couponCode == null || couponCode === '' || validCode(code), 'Enter a valid coupon code.');
    const quote = await priceOrder(db, items, code);
    if (quote.error) throw new HttpError(409, quote.error);
    return quote.bill;
  }
  if (path === '/api/orders' && method === 'GET') {
    const customer = accountToken(req) ? (await requireCustomer(req)).id : customerId(req);
    const { rows } = await db.query(`SELECT ${orderFields} FROM orders WHERE customer = $1 ORDER BY created_at DESC LIMIT 50`, [customer]);
    return rows;
  }
  if (path === '/api/orders' && method === 'POST') {
    limit(req, 'orders', 60);
    const { id: customer } = await requireCustomer(req);
    const { location, recipient, address, items, requestId, expectedTotal, couponCode } = await body(req);
    requireValue(typeof requestId === 'string' && uuid.test(requestId), 'Refresh checkout and try again.');
    const existing = () => db.query(`SELECT ${orderFields} FROM orders WHERE customer = $1 AND request_id = $2`, [customer, requestId]);
    const prior = (await existing()).rows[0];
    if (prior) return prior;
    const destination = deliveryAddress(location);
    requireValue(destination, 'Enter an Indian city, state and six-digit PIN code. Check that your map pin is within India.');
    const coverage = await getDelivery(db);
    if (coverage.enabled && !destination.pin) {
      throw new HttpError(409, 'Drop a delivery pin so we can check the kitchen’s delivery area.');
    }
    if (coverage.enabled && distanceKm(coverage.center, destination.pin) > coverage.radiusKm) {
      throw new HttpError(409, 'This address is outside the kitchen’s ' + coverage.radiusKm + ' km delivery radius.');
    }
    const area = destination.city + ', ' + destination.state;
    requireValue(typeof recipient === 'string' && recipient.trim().length >= 2 && recipient.length <= 80 &&
      typeof address === 'string' && address.trim().length >= 8 && address.length <= 320, 'Enter your name and a complete delivery address.');
    const code = normalizeCode(couponCode);
    requireValue(validItems(items), 'Check your bag quantities.');
    requireValue(couponCode == null || couponCode === '' || validCode(code), 'Enter a valid coupon code.');
    requireValue(Number.isInteger(expectedTotal), 'Review your bag total.');
    const { orderItems, bill, error } = await priceOrder(db, items, code);
    if (error || bill.couponError) throw new HttpError(409, error || bill.couponError);
    if (expectedTotal !== bill.total) throw new HttpError(409, 'Prices changed. Review the updated total.');
    const eta = Math.max(...orderItems.map(item => item.time));
    const { rows } = await db.query(`INSERT INTO orders
      (id, customer, request_id, area, recipient, address, items, subtotal, fee, total, eta, delivery_location,
       packing_fee, discount, coupon_code)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) ON CONFLICT (customer, request_id) DO NOTHING
      RETURNING ${orderFields}`, [randomUUID(), customer, requestId, area, recipient.trim(), address.trim(),
      JSON.stringify(orderItems), bill.subtotal, bill.fee, bill.total, eta, JSON.stringify(destination),
      bill.packingFee, bill.discount, bill.couponCode]);
    return rows[0] || (await existing()).rows[0];
  }
  if (method === 'POST' && path === '/api/admin/login') {
    limit(req, 'login', 20);
    const { email, password } = await body(req);
    if (typeof email !== 'string' || typeof password !== 'string' ||
      ![equal(email.trim().toLowerCase(), adminEmail), equal(password, adminPassword)].every(Boolean)) {
      throw new HttpError(401, 'Email or password is incorrect.');
    }
    const expires = String(Date.now() + 8 * 60 * 60 * 1000);
    return { token: expires + '.' + sign(expires) };
  }
  if (path.startsWith('/api/admin/')) {
    requireAdmin(req);
    if (method === 'GET' && path === '/api/admin/orders') {
      const { rows } = await db.query(`SELECT ${orderFields} FROM orders ORDER BY (status = 4), created_at DESC LIMIT 250`);
      const { rows: [stats] } = await db.query(`SELECT
        count(*) FILTER (WHERE status < 4)::integer AS active,
        count(*) FILTER (WHERE status = 4)::integer AS delivered,
        coalesce(sum(total) FILTER (WHERE status = 4), 0)::bigint AS revenue FROM orders`);
      return { orders: rows, stats };
    }
    const [, id] = path.match(/^\/api\/admin\/orders\/([^/]+)$/) || [];
    if (id && uuid.test(id) && method === 'PATCH') {
      const { status } = await body(req);
      requireValue(Number.isInteger(status) && status >= 1 && status < steps.length, 'Invalid order status.');
      const { rows } = await db.query(`UPDATE orders SET status = $2 WHERE id = $1 AND status = $2 - 1 RETURNING ${orderFields}`, [id, status]);
      if (!rows.length) throw new HttpError(409, 'Order already changed. Refresh and try again.');
      return rows[0];
    }
    if (path === '/api/admin/pricing' && method === 'GET') {
      const [charges, coupons] = await Promise.all([getCharges(db), getCoupons(db, false)]);
      return { charges, coupons };
    }
    if (path === '/api/admin/charges' && method === 'PATCH') {
      const charges = validCharges(await body(req));
      requireValue(charges, 'Enter valid delivery and packing fees and a free-delivery threshold.');
      return saveCharges(db, charges);
    }
    if (path === '/api/admin/coupons' && method === 'POST') {
      const coupon = validCoupon(await body(req));
      requireValue(coupon, 'Enter a valid coupon code, discount and minimum subtotal.');
      const created = await createCoupon(db, coupon);
      if (!created) throw new HttpError(409, 'That coupon code already exists.');
      return created;
    }
    const [, code] = path.match(/^\/api\/admin\/coupons\/([A-Z0-9]{3,20})$/) || [];
    if (code && method === 'PATCH') {
      const { active } = await body(req);
      requireValue(typeof active === 'boolean', 'Choose whether the coupon is active.');
      const coupon = await setCouponActive(db, code, active);
      if (!coupon) throw new HttpError(404, 'Coupon not found.');
      return coupon;
    }
    if (path === '/api/admin/menu' && method === 'POST') {
      const draft = newDish(await body(req));
      requireValue(draft, 'Enter a valid name, description, category, dietary type, price and prep time.');
      const created = await createDish(db, draft);
      if (!created) throw new HttpError(409, 'A dish with this name already exists.');
      return created;
    }
    if (path === '/api/admin/delivery' && method === 'PATCH') {
      const settings = deliverySettings(await body(req));
      requireValue(settings, 'Set a kitchen map pin and a radius between 0.1 and 5,000 km.');
      return saveDelivery(db, settings);
    }
    const [, dishId] = path.match(/^\/api\/admin\/menu\/([a-z0-9-]+)$/) || [];
    if (dishId && method === 'PATCH' && await dishExists(db, dishId)) {
      const { price, available } = await body(req);
      requireValue(Number.isInteger(price) && price >= 1 && price <= 9999 && typeof available === 'boolean', 'Enter a valid price and availability.');
      await db.query(`INSERT INTO menu_overrides VALUES ($1,$2,$3)
        ON CONFLICT (id) DO UPDATE SET price = excluded.price, available = excluded.available`, [dishId, price, available]);
      return { id: dishId, price, available };
    }
  }
  throw new HttpError(404, 'Page not found.');
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (origin && origins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Customer-Token, X-Account-Token');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  }
  try {
    if (origin && !origins.includes(origin)) throw new HttpError(403, 'Origin is not allowed.');
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
    const result = await route(req, new URL(req.url, 'http://localhost').pathname);
    res.end(JSON.stringify(result));
  } catch (error) {
    if (!error.status) console.error(error);
    res.writeHead(error.status || 500).end(JSON.stringify({ error: error.status ? error.message : 'Something went wrong. Please try again.' }));
  }
});
server.listen(Number(process.env.PORT || 4000), production ? '0.0.0.0' : '127.0.0.1', () => console.log('Zing API listening on ' + server.address().port));
