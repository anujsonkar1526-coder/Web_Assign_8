import React, { Suspense, useEffect, useState } from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { DeliveryMap } from './location.jsx';

export function DishForm({ categories, photos, onCreate, onClose, expired }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const { name, description, price, category, minutes, dietary, image } = Object.fromEntries(fields);
    setWorking(true);
    setError('');
    try {
      await onCreate({
        name, description, price: Number(price), category: Number(category),
        minutes: Number(minutes), vegetarian: dietary === 'veg', image,
      });
      onClose();
    } catch (failure) {
      if (failure.status === 401) expired();
      setError(failure.message);
    } finally {
      setWorking(false);
    }
  }
  return <form className="stack" onSubmit={submit}>
    <label>Dish name<input name="name" minLength={2} maxLength={80} required /></label>
    <label>Description<textarea name="description" minLength={5} maxLength={240} required /></label>
    <div className="kitchen-field-grid">
      <label>Category<select name="category" defaultValue="" required>
        <option value="" disabled>Select category</option>
        {categories.slice(1).map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
      </select></label>
      <label>Dietary type<select name="dietary" defaultValue="veg"><option value="veg">Vegetarian</option><option value="nonveg">Non-vegetarian</option></select></label>
      <label>Price (₹)<input name="price" type="number" min="1" max="9999" required /></label>
      <label>Prep time (minutes)<input name="minutes" type="number" min="1" max="180" required /></label>
    </div>
    <label>Menu photo<select name="image" defaultValue=""><option value="">Use dish placeholder</option>
      {photos.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </select></label>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="lime-button wide" disabled={working}>{working ? 'Adding dish…' : 'Add to menu'} <ArrowRight size={16} /></button>
  </form>;
}

export function DeliverySettings({ settings, save, expired }) {
  const [draft, setDraft] = useState(settings);
  const [working, setWorking] = useState(false);
  const [feedback, setFeedback] = useState(null);
  useEffect(() => { setDraft(settings); }, [settings]);

  function update(values) {
    setDraft(current => ({ ...current, ...values }));
    setFeedback(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (draft.enabled && !draft.center) {
      setFeedback({ error: true, text: 'Pin the kitchen on the map to enable the radius.' });
      return;
    }
    setWorking(true);
    setFeedback(null);
    try {
      const result = await save({ ...draft, radiusKm: Number(draft.radiusKm) });
      setDraft(result);
      setFeedback({ text: 'Delivery settings saved.' });
    } catch (failure) {
      if (failure.status === 401) expired();
      setFeedback({ error: true, text: failure.message });
    } finally { setWorking(false); }
  }

  const radiusKm = Number(draft.radiusKm);
  const preview = draft.center && radiusKm >= .1 && radiusKm <= 5000 ? { ...draft, radiusKm } : undefined;
  return <form className="stack delivery-settings" onSubmit={submit}>
    <label className="check delivery-toggle"><input type="checkbox" checked={draft.enabled} onChange={event => update({ enabled: event.target.checked })} /> Restrict orders to the kitchen radius</label>
    <p className="muted">{draft.enabled ? 'Customers must pin an address within the radius to order.' : 'Any Indian address can be used for demo orders.'}</p>
    <label>Radius (km)<input type="number" inputMode="decimal" min="0.1" max="5000" step="0.1" required value={draft.radiusKm} onChange={event => update({ radiusKm: event.target.value })} /></label>
    <Suspense fallback={<p className="muted" role="status">Loading kitchen map…</p>}>
      <DeliveryMap kitchen city="Bengaluru" pin={draft.center} coverage={preview} onPin={center => update({ center })} />
    </Suspense>
    {feedback && <p className={feedback.error ? 'error' : 'muted'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    <button className="dark-button" disabled={working}><MapPin size={16} /> {working ? 'Saving…' : 'Save delivery area'}</button>
  </form>;
}
