import React, { lazy, Suspense, useState } from 'react';
import { ArrowRight } from 'lucide-react';
export const DeliveryMap = lazy(() => import('./delivery-map.jsx'));

export const blankLocation = { city: '', state: '', postcode: '', pin: null };
export const mapUrl = ({ lat, lng }) => 'https://www.openstreetmap.org/?mlat=' + lat + '&mlon=' + lng + '#map=17/' + lat + '/' + lng;

export default function LocationForm({ value, states, coverage, onSave }) {
  const [draft, setDraft] = useState(value || blankLocation);
  const [error, setError] = useState('');
  const update = (key, value) => setDraft(current => ({ ...current, [key]: value, ...(['city', 'state', 'postcode'].includes(key) && current[key] !== value ? { pin: null } : {}) }));

  return <form className="stack location-form" onSubmit={event => {
    event.preventDefault();
    if (draft.city.trim().length < 2) {
      const field = event.currentTarget.elements.city;
      field.setCustomValidity('Enter a city or town with at least two characters.');
      field.reportValidity();
      return;
    }
    if (coverage?.enabled && !draft.pin) {
      setError('Drop a delivery pin on the map to continue.');
      return;
    }
    onSave({ ...draft, city: draft.city.trim() });
  }}>
    <p className="muted">{coverage?.enabled ? 'Delivery is limited to ' + coverage.radiusKm + ' km from the kitchen.' : 'Enter any Indian delivery address for your demo order.'}</p>
    <div className="location-fields">
      <label>City or town<input name="city" autoComplete="address-level2" required minLength={2} maxLength={80}
        value={draft.city} onChange={event => { event.target.setCustomValidity(''); update('city', event.target.value); }} /></label>
      <label>State or union territory<select required autoComplete="address-level1" value={draft.state} onChange={event => update('state', event.target.value)}>
        <option value="">Select a state or UT</option>{states.map(state => <option key={state}>{state}</option>)}
      </select></label>
      <label>PIN code<input inputMode="numeric" autoComplete="postal-code" required pattern="[1-9][0-9]{5}" maxLength={6}
        title="Enter a six-digit Indian postal PIN code" value={draft.postcode} onChange={event => update('postcode', event.target.value)} /></label>
    </div>
    <Suspense fallback={<p className="muted" role="status">Loading India map…</p>}><DeliveryMap city={draft.city} pin={draft.pin} coverage={coverage?.enabled ? coverage : undefined} required={coverage?.enabled} onPin={pin => { setError(''); update('pin', pin); }} /></Suspense>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="lime-button wide" disabled={!states.length}>Save delivery location <ArrowRight size={17} /></button>
  </form>;
}
