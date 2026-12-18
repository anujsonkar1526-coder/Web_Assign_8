import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Tag, X } from 'lucide-react';
import { api, money } from './shared.jsx';

export const couponSavings = coupon => coupon.kind === 'percent' ? coupon.amount + '% off' : money(coupon.amount) + ' off';

export function Bill({ subtotal, fee, packingFee, discount, couponCode, total }) {
  return <dl className="bill">
    <div><dt>Food subtotal</dt><dd>{money(subtotal)}</dd></div>
    <div><dt>Delivery</dt><dd>{fee ? money(fee) : 'Free'}</dd></div>
    <div><dt>Packing</dt><dd>{money(packingFee)}</dd></div>
    {couponCode && <div className="bill-discount"><dt>Coupon · {couponCode}</dt><dd>−{money(discount)}</dd></div>}
    <div><dt>Total</dt><dd>{money(total)}</dd></div>
  </dl>;
}

export function CouponPicker({ coupons, subtotal, selected, bill, apply }) {
  const [entry, setEntry] = useState('');
  const [error, setError] = useState('');

  function select(code) {
    setError('');
    setEntry('');
    apply(code);
  }

  return <section className="coupon-picker" aria-labelledby="coupon-title">
    <h3 id="coupon-title"><Tag size={17} /> Coupons</h3>
    <form onSubmit={event => {
      event.preventDefault();
      const code = entry.trim().toUpperCase();
      if (!/^[A-Z0-9]{3,20}$/.test(code)) { setError('Enter a coupon code with 3–20 letters or numbers.'); return; }
      select(code);
    }}>
      <label className="sr-only" htmlFor="coupon-entry">Coupon code</label>
      <input id="coupon-entry" placeholder="Enter coupon code" value={entry} onChange={event => { setEntry(event.target.value); setError(''); }} maxLength={20} required />
      <button className="outline" type="submit">Apply code</button>
    </form>
    {selected && <div className="coupon-selected"><span>{selected}{bill?.couponCode === selected && ' applied'}</span><button className="icon-button" type="button" onClick={() => select('')} aria-label="Remove coupon"><X size={15} /></button></div>}
    {(error || bill?.couponError) && <p className="error" role="alert">{error || bill.couponError}</p>}
    {coupons.length > 0 && <ul className="coupon-list">{coupons.map(coupon => <li key={coupon.code}>
      <div><strong>{coupon.code}</strong><small>{couponSavings(coupon)}{coupon.minimum > 0 && ' on food orders of ' + money(coupon.minimum) + '+'}</small></div>
      <button className="outline" type="button" aria-label={'Apply ' + coupon.code} disabled={selected === coupon.code || subtotal < coupon.minimum} onClick={() => select(coupon.code)}>{selected === coupon.code ? 'Selected' : 'Apply'}</button>
    </li>)}</ul>}
  </section>;
}

export function PricingSettings({ token, expired }) {
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(async signal => {
    try {
      setSettings(await api('/admin/pricing', { admin: token, signal }));
      setError('');
    } catch (failure) {
      if (signal?.aborted) return;
      setError(failure.message);
      if (failure.status === 401) expired();
    }
  }, [token, expired]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function request(path, method, data) {
    try { return await api(path, { method, admin: token, data }); }
    catch (failure) { if (failure.status === 401) expired(); throw failure; }
  }
  async function saveCharges(values) {
    const charges = await request('/admin/charges', 'PATCH', values);
    setSettings(current => ({ ...current, charges }));
  }
  async function addCoupon(values) {
    const coupon = await request('/admin/coupons', 'POST', values);
    setSettings(current => ({ ...current, coupons: [...current.coupons, coupon].sort((a, b) => a.code.localeCompare(b.code)) }));
  }
  async function toggle(coupon) {
    const updated = await request('/admin/coupons/' + coupon.code, 'PATCH', { active: !coupon.active });
    setSettings(current => ({ ...current, coupons: current.coupons.map(item => item.code === updated.code ? updated : item) }));
  }

  if (error) return <div><p role="alert" className="error">{error}</p><button className="outline" onClick={() => load()}>Retry</button></div>;
  if (!settings) return <p className="muted" role="status">Loading charges and coupons…</p>;
  return <div className="pricing-settings">
    <ChargeForm values={settings.charges} save={saveCharges} />
    <section className="pricing-card"><h3>Coupons</h3><CouponForm create={addCoupon} />
      <ul className="coupon-list">{settings.coupons.map(coupon => <AdminCoupon key={coupon.code} coupon={coupon} toggle={toggle} />)}</ul>
    </section>
  </div>;
}

function ChargeForm({ values, save }) {
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setSaving(true);
    setFeedback(null);
    try {
      await save(Object.fromEntries(Array.from(fields, ([field, value]) => [field, Number(value)])));
      setFeedback({ text: 'Charges saved.' });
    } catch (failure) { setFeedback({ error: true, text: failure.message }); }
    finally { setSaving(false); }
  }
  return <section className="pricing-card"><h3>Checkout charges</h3>
    <form className="stack" onSubmit={submit} onChange={() => setFeedback(null)}>
      <label>Delivery fee (₹)<input type="number" name="deliveryFee" min="0" max="9999" defaultValue={values.deliveryFee} required /></label>
      <label>Packing fee (₹)<input type="number" name="packingFee" min="0" max="9999" defaultValue={values.packingFee} required /></label>
      <label>Free delivery from (₹)<input type="number" name="freeDeliveryMin" min="0" max="50000" defaultValue={values.freeDeliveryMin} required /></label>
      <p className="muted">Free delivery uses the food subtotal before coupons and packing. Enter 0 for free delivery on every order.</p>
      {feedback && <p className={feedback.error ? 'error' : 'muted'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      <button className="dark-button" disabled={saving}>{saving ? 'Saving…' : 'Save charges'}</button>
    </form>
  </section>;
}

function CouponForm({ create }) {
  const [kind, setKind] = useState('fixed');
  const [working, setWorking] = useState(false);
  const [feedback, setFeedback] = useState(null);
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setWorking(true);
    setFeedback(null);
    try {
      await create({ code: fields.get('code'), kind, amount: Number(fields.get('amount')), minimum: Number(fields.get('minimum')) });
      form.reset();
      setKind('fixed');
      setFeedback({ text: 'Coupon created and visible to customers.' });
    } catch (failure) { setFeedback({ error: true, text: failure.message }); }
    finally { setWorking(false); }
  }
  return <form className="stack" onSubmit={submit} onChange={() => setFeedback(null)}>
    <div className="kitchen-field-grid">
      <label>Code<input name="code" minLength={3} maxLength={20} pattern="[A-Za-z0-9]{3,20}" placeholder="SAVE50" required /></label>
      <label>Discount type<select value={kind} onChange={event => setKind(event.target.value)}><option value="fixed">Fixed amount</option><option value="percent">Percentage</option></select></label>
      <label>{kind === 'fixed' ? 'Discount (₹)' : 'Discount (%)'}<input name="amount" type="number" min="1" max={kind === 'fixed' ? 9999 : 100} required /></label>
      <label>Minimum subtotal (₹)<input name="minimum" type="number" min="0" max="50000" defaultValue="0" required /></label>
    </div>
    {feedback && <p className={feedback.error ? 'error' : 'muted'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    <button className="lime-button" disabled={working}><Plus size={16} /> {working ? 'Creating…' : 'Create coupon'}</button>
  </form>;
}

function AdminCoupon({ coupon, toggle }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function change() {
    setPending(true);
    setError('');
    try { await toggle(coupon); }
    catch (failure) { setError(failure.message); }
    finally { setPending(false); }
  }
  return <li><div><b>{coupon.code}</b><small>{couponSavings(coupon)} · Min. {money(coupon.minimum)} · {coupon.active ? 'Active' : 'Inactive'}</small>
    {error && <p className="error" role="alert">{error}</p>}</div>
    <button type="button" className="outline" onClick={change} disabled={pending} aria-label={(coupon.active ? 'Deactivate ' : 'Activate ') + coupon.code}>{coupon.active ? 'Deactivate' : 'Activate'}</button>
  </li>;
}
