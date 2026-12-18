import { randomUUID } from 'node:crypto';
import { categories, menu } from './menu.js';
import { validMapPin } from './india.js';

const nameKey = name => name.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');
const defaultDelivery = { enabled: false, center: null, radiusKm: 5 };

export async function getCatalogue(db) {
  const [overrides, custom] = await Promise.all([
    db.query('SELECT id, price, available FROM menu_overrides'),
    db.query('SELECT dish FROM kitchen_dishes ORDER BY created_at DESC, id'),
  ]);
  const updates = new Map(overrides.rows.map(row => [row.id, row]));
  return [...custom.rows.map(row => row.dish), ...menu].map(dish => ({
    ...dish,
    available: true,
    ...updates.get(dish.id),
  }));
}

export function newDish(values) {
  const name = typeof values.name === 'string' ? values.name.trim() : '';
  const desc = typeof values.description === 'string' ? values.description.trim() : '';
  const { price, category, minutes, vegetarian, image } = values;
  if (name.length < 2 || name.length > 80 || desc.length < 5 || desc.length > 240 ||
      !Number.isInteger(price) || price < 1 || price > 9999 ||
      !Number.isInteger(category) || category < 1 || category >= categories.length ||
      !Number.isInteger(minutes) || minutes < 1 || minutes > 180 ||
      typeof vegetarian !== 'boolean' || !(image === '' || menu.some(dish => dish.id === image))) return null;

  return {
    id: randomUUID(), name, desc, price, cat: category, time: minutes, veg: vegetarian,
    image: image || null, rating: null, tags: categories[category].toLowerCase() + ' ' + desc.toLowerCase(),
  };
}

export async function createDish(db, dish) {
  const key = nameKey(dish.name);
  if (menu.some(item => nameKey(item.name) === key)) return null;
  const { rows: [row] } = await db.query(`INSERT INTO kitchen_dishes (id, name_key, dish) VALUES ($1,$2,$3)
    ON CONFLICT (name_key) DO NOTHING RETURNING dish`, [dish.id, key, JSON.stringify(dish)]);
  return row && { ...row.dish, available: true };
}

export async function dishExists(db, id) {
  if (menu.some(dish => dish.id === id)) return true;
  const { rows } = await db.query('SELECT id FROM kitchen_dishes WHERE id = $1', [id]);
  return rows.length > 0;
}

export function deliverySettings({ enabled, center, radiusKm }) {
  if (typeof enabled !== 'boolean' || !Number.isFinite(radiusKm) || radiusKm < .1 || radiusKm > 5000 ||
      ((enabled || center != null) && !validMapPin(center))) return null;
  return { enabled, radiusKm, center: center ? { lat: center.lat, lng: center.lng } : null };
}

export async function getDelivery(db) {
  const { rows: [row] } = await db.query('SELECT settings FROM kitchen_delivery WHERE singleton = TRUE');
  return row?.settings || defaultDelivery;
}

export async function saveDelivery(db, settings) {
  await db.query(`INSERT INTO kitchen_delivery VALUES (TRUE,$1)
    ON CONFLICT (singleton) DO UPDATE SET settings = excluded.settings`, [JSON.stringify(settings)]);
  return settings;
}

export function distanceKm(first, second) {
  const radians = Math.PI / 180;
  const lat = (second.lat - first.lat) * radians;
  const lng = (second.lng - first.lng) * radians;
  const haversine = Math.sin(lat / 2) ** 2 +
    Math.cos(first.lat * radians) * Math.cos(second.lat * radians) * Math.sin(lng / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.min(1, Math.sqrt(haversine)));
}
