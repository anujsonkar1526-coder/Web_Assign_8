import React, { useEffect, useRef } from 'react';
import { Utensils, X, Zap } from 'lucide-react';

export const money = value => '₹' + Number(value).toLocaleString('en-IN');
export const photo = id => '/food/' + id + '.webp';
export function DishImage({ dish, alt = '', loading }) {
  const image = dish && ('image' in dish ? dish.image : dish.id);
  return image ? <img src={photo(image)} alt={alt} loading={loading} /> :
    <span className="dish-placeholder" aria-hidden="true"><Utensils size={22} /></span>;
}
export const orderCode = id => 'ZG-' + id.slice(0, 6).toUpperCase();
export const time = date => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date));
export const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem('zing:' + key)) ?? fallback; } catch { return fallback; } };
export const save = (key, value) => localStorage.setItem('zing:' + key, JSON.stringify(value));
export function customerToken() {
  let value = read('customer', '');
  if (!/^[a-f\d]{64}$/.test(value)) {
    value = Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
    save('customer', value);
  }
  return value;
}

export async function api(path, { method = 'GET', data, admin, customer, account, signal } = {}) {
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  let response;
  try {
    response = await fetch(base + '/api' + path, {
      method, signal,
      headers: {
        ...(data ? { 'Content-Type': 'application/json' } : {}),
        ...(admin ? { Authorization: 'Bearer ' + admin } : {}),
        ...(customer ? { 'X-Customer-Token': customerToken() } : {}),
        ...(account ? { 'X-Account-Token': account } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Could not reach the kitchen. Please try again.');
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    const error = new Error(result?.error || 'The kitchen is unavailable. Please try again.');
    error.status = response.status;
    throw error;
  }
  return result;
}

export function Brand() {
  return <a className="brand" href="/" aria-label="Zing Kitchen home"><span className="brand-mark"><Zap size={21} fill="currentColor" /></span><span>zing<span className="brand-dot">.</span><small>KITCHEN</small></span></a>;
}

export function Dialog({ title, onClose, children, drawer = false, layout = '' }) {
  const dialog = useRef();
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} className={drawer ? 'drawer' : layout} aria-label={title}
    onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === dialog.current) onClose(); }}>
    <div className="dialog-inner"><div className="dialog-head"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={21} /></button></div>{children}</div>
  </dialog>;
}
