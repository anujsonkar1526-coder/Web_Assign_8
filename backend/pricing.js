import { getCatalogue } from './kitchen.js';

const defaultCharges = { deliveryFee: 19, packingFee: 10, freeDeliveryMin: 299 };

export async function initPricing(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS kitchen_charges (
    singleton BOOLEAN PRIMARY KEY CHECK (singleton), charges JSONB NOT NULL
  )`);
  await db.query(`CREATE TABLE IF NOT EXISTS coupons (
    code TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('fixed', 'percent')),
    amount INTEGER NOT NULL CHECK (amount > 0), minimum INTEGER NOT NULL CHECK (minimum >= 0),
    active BOOLEAN NOT NULL DEFAULT TRUE
  )`);
  await db.query(`INSERT INTO coupons (code, kind, amount, minimum)
    VALUES ('ZING30', 'fixed', 30, 299), ('FRESH10', 'percent', 10, 199)
    ON CONFLICT (code) DO NOTHING`);
  await db.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS packing_fee INTEGER NOT NULL DEFAULT 0');
  await db.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount INTEGER NOT NULL DEFAULT 0');
  await db.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_code TEXT');
}

export async function getCharges(db) {
  const { rows: [row] } = await db.query('SELECT charges FROM kitchen_charges WHERE singleton = TRUE');
  return row?.charges || defaultCharges;
}

export async function getCoupons(db, activeOnly = true) {
  const { rows } = await db.query(activeOnly ? 'SELECT * FROM coupons WHERE active ORDER BY code' : 'SELECT * FROM coupons ORDER BY code');
  return rows;
}

export function validCharges({ deliveryFee, packingFee, freeDeliveryMin }) {
  if (!validAmount(deliveryFee, 0, 9999) || !validAmount(packingFee, 0, 9999) ||
      !validAmount(freeDeliveryMin, 0, 50000)) return null;
  return { deliveryFee, packingFee, freeDeliveryMin };
}

function validAmount(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

export async function saveCharges(db, charges) {
  await db.query(`INSERT INTO kitchen_charges VALUES (TRUE,$1)
    ON CONFLICT (singleton) DO UPDATE SET charges = excluded.charges`, [JSON.stringify(charges)]);
  return charges;
}

export const normalizeCode = value => typeof value === 'string' ? value.trim().toUpperCase() : '';
export const validCode = code => /^[A-Z0-9]{3,20}$/.test(code);

export function validCoupon({ code: enteredCode, kind, amount, minimum }) {
  const code = normalizeCode(enteredCode);
  if (!validCode(code) || !['fixed', 'percent'].includes(kind) ||
      !validAmount(amount, 1, kind === 'percent' ? 100 : 9999) ||
      !validAmount(minimum, 0, 50000)) return null;
  return { code, kind, amount, minimum };
}

export async function createCoupon(db, { code, kind, amount, minimum }) {
  const { rows: [row] } = await db.query(`INSERT INTO coupons (code, kind, amount, minimum) VALUES ($1,$2,$3,$4)
    ON CONFLICT (code) DO NOTHING RETURNING *`, [code, kind, amount, minimum]);
  return row;
}

export async function setCouponActive(db, code, active) {
  const { rows: [row] } = await db.query('UPDATE coupons SET active = $2 WHERE code = $1 RETURNING *', [code, active]);
  return row;
}

export function validItems(items) {
  return Array.isArray(items) && items.length > 0 && items.length <= 100 &&
    items.every(item => item && typeof item.id === 'string' && validAmount(item.qty, 1, 10)) &&
    new Set(items.map(item => item.id)).size === items.length;
}

export async function priceOrder(db, items, couponCode) {
  const [dishes, charges, coupons] = await Promise.all([
    getCatalogue(db), getCharges(db), couponCode ? getCoupons(db) : [],
  ]);
  const available = new Map(dishes.filter(dish => dish.available).map(dish => [dish.id, dish]));
  const orderItems = [];
  for (const { id, qty } of items) {
    const dish = available.get(id);
    if (!dish) return { error: 'A dish in your bag sold out. Review your bag.' };
    orderItems.push({ id, name: dish.name, price: dish.price, qty, time: dish.time });
  }
  const subtotal = orderItems.reduce((sum, item) => sum + item.qty * item.price, 0);
  const fee = subtotal >= charges.freeDeliveryMin ? 0 : charges.deliveryFee;
  const packingFee = charges.packingFee;
  const coupon = coupons.find(candidate => candidate.code === couponCode);
  const couponError = couponCode && (!coupon ? 'This coupon is unavailable.' :
    subtotal < coupon.minimum ? 'Add ₹' + (coupon.minimum - subtotal) + ' in food to use ' + coupon.code + '.' : '');
  const applied = couponError ? null : coupon;
  const discount = applied ? Math.min(subtotal, applied.kind === 'percent' ?
    Math.floor(subtotal * applied.amount / 100) : applied.amount) : 0;
  return {
    orderItems,
    bill: { subtotal, fee, packingFee, discount, couponCode: applied?.code || null,
      total: subtotal + fee + packingFee - discount, couponError },
  };
}
