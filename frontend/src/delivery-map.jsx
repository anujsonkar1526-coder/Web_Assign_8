import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, MapPin, X } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

const INDIA = [22.5, 80.5];
const bounds = L.latLngBounds([6, 67], [38, 98]);
const zoomByCity = {
  bengaluru: [12.97, 77.59], bangalore: [12.97, 77.59], mumbai: [19.076, 72.878],
  delhi: [28.614, 77.209], 'new delhi': [28.614, 77.209], kolkata: [22.573, 88.364],
  chennai: [13.083, 80.271], hyderabad: [17.385, 78.487], pune: [18.52, 73.857],
  ahmedabad: [23.023, 72.571], lucknow: [26.847, 80.947], jaipur: [26.912, 75.787],
  kochi: [9.931, 76.267], guwahati: [26.144, 91.736], patna: [25.594, 85.138],
  bhubaneswar: [20.296, 85.825], chandigarh: [30.733, 76.779],
};

export default function DeliveryMap({ city = '', pin, onPin, coverage, kitchen = false, required = false }) {
  const container = useRef();
  const mapRef = useRef();
  const marker = useRef();
  const boundary = useRef();
  const choose = useRef(onPin);
  const initialPin = useRef(pin);
  const initialCoverage = useRef(coverage);
  const [notice, setNotice] = useState('');
  choose.current = onPin;

  useEffect(() => {
    const startingPin = initialPin.current;
    const map = L.map(container.current, { minZoom: 4, scrollWheelZoom: false, maxBounds: bounds.pad(.18) });
    map.setView(startingPin ? [startingPin.lat, startingPin.lng] : INDIA, startingPin ? 15 : 4);
    const area = initialCoverage.current;
    if (area && !startingPin) {
      const circle = L.circle([area.center.lat, area.center.lng], { radius: area.radiusKm * 1000 }).addTo(map);
      map.fitBounds(circle.getBounds(), { padding: [18, 18], maxZoom: 15 });
      circle.remove();
    }
    mapRef.current = map;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).on('tileerror', () => setNotice('Map tiles could not load. You can still enter your postal address.')).addTo(map);
    map.on('click', ({ latlng }) => choosePoint(latlng));
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(container.current);
    return () => { resize.disconnect(); map.remove(); mapRef.current = null; marker.current = null; boundary.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    marker.current?.remove();
    marker.current = pin ? L.circleMarker([pin.lat, pin.lng], { radius: 10, color: '#fff', weight: 3, fillColor: '#614079', fillOpacity: 1, interactive: false }).addTo(map) : null;
  }, [pin]);

  const center = coverage?.center;
  const radius = coverage?.radiusKm;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    boundary.current?.remove();
    boundary.current = center && radius > 0 ? L.circle([center.lat, center.lng], {
      radius: radius * 1000, color: '#704d8b', weight: 2, fillColor: '#a577bf',
      fillOpacity: .18, interactive: false,
    }).addTo(map) : null;
  }, [center, radius]);

  useEffect(() => {
    if (pin) return;
    const center = zoomByCity[city.trim().toLowerCase()];
    if (center) mapRef.current?.setView(center, 11);
  }, [city, pin]);

  function choosePoint(point) {
    if (!bounds.contains(point)) {
      setNotice('Choose a map pin within the India map area.');
      return;
    }
    setNotice('');
    choose.current({ lat: Number(point.lat.toFixed(6)), lng: Number(point.lng.toFixed(6)) });
  }

  function useLocation() {
    if (!navigator.geolocation) { setNotice('Location access is unavailable. Tap the map to choose a pin.'); return; }
    setNotice('Finding your location…');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (!mapRef.current) return;
      const point = L.latLng(coords.latitude, coords.longitude);
      if (bounds.contains(point)) mapRef.current.setView(point, 16);
      choosePoint(point);
    }, () => { if (mapRef.current) setNotice('Could not access your location. Tap the map to choose a pin.'); }, { timeout: 8500 });
  }

  return <div className="map-picker">
    <div className="delivery-map" ref={container} role="region" aria-label={kitchen ? "Kitchen delivery radius map" : "Interactive India delivery map"} />
    <div className="map-actions">
      <button type="button" className="outline" onClick={useLocation}><LocateFixed size={16} /> Use my location</button>
      <button type="button" className="outline" onClick={() => { const center = mapRef.current?.getCenter(); if (center) choosePoint(center); }}><MapPin size={16} /> Pin map centre</button>
      {center && radius > 0 && <button type="button" className="outline" onClick={() => {
        const bounds = boundary.current?.getBounds();
        if (bounds) mapRef.current?.fitBounds(bounds, { padding: [18, 18], maxZoom: 15 });
      }}>Show radius</button>}
      {pin && <button type="button" className="outline" onClick={() => { setNotice(''); onPin(null); }}><X size={15} /> Remove pin</button>}
    </div>
    <div className="muted" role="status">{notice || (pin ? (kitchen ? 'Kitchen location pinned' : 'Location pinned') : kitchen ?
      'Tap the map to pin the kitchen.' : required ? 'Tap the map to pin your delivery address.' : 'Tap the map to drop an optional delivery pin.')}</div>
  </div>;
}
