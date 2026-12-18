export const states = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
  'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka',
  'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

export function validMapPin(pin) {
  return pin && Number.isFinite(pin.lat) && Number.isFinite(pin.lng) &&
    pin.lat >= 6 && pin.lat <= 38 && pin.lng >= 67 && pin.lng <= 98;
}

export function deliveryAddress(location) {
  if (!location || typeof location.city !== 'string' || typeof location.postcode !== 'string' ||
      !states.includes(location.state) || !/^[1-9][0-9]{5}$/.test(location.postcode)) return null;
  const city = location.city.trim();
  if (city.length < 2 || city.length > 80 || /[\r\n]/.test(city)) return null;
  const { pin } = location;
  if (pin != null && !validMapPin(pin)) return null;
  return { city, state: location.state, postcode: location.postcode, pin: pin ? { lat: pin.lat, lng: pin.lng } : null };
}
