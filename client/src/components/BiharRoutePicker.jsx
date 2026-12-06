import { useEffect, useRef, useState } from 'react';

const BIHAR_CENTER = [26.8, 84.5];
const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
let leafletPromise;

function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletPromise) leafletPromise = new Promise((resolve, reject) => {
    if (!document.querySelector('link[data-rideyou-leaflet]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet'; link.href = LEAFLET_CSS; link.dataset.rideyouLeaflet = 'true';
      document.head.appendChild(link);
    }
    const existing = document.querySelector('script[data-rideyou-leaflet]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.L), { once: true });
      existing.addEventListener('error', reject, { once: true });
      if (window.L) resolve(window.L);
      return;
    }
    const script = document.createElement('script');
    script.src = LEAFLET_JS; script.async = true; script.dataset.rideyouLeaflet = 'true';
    script.onload = () => resolve(window.L);
    script.onerror = () => reject(new Error('Map library load nahi ho paayi. Internet connection check karein.'));
    document.head.appendChild(script);
  });
  return leafletPromise;
}

function MapCanvas({ pickupPoint, dropPoint, routeGeometry, onMapPick = () => {}, activeField = 'pickup' }) {
  const [ready, setReady] = useState(false);
  const elementRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef(null);
  const pickHandlerRef = useRef(onMapPick);
  const activeFieldRef = useRef(activeField);
  useEffect(() => { pickHandlerRef.current = onMapPick; activeFieldRef.current = activeField; }, [onMapPick, activeField]);

  useEffect(() => {
    let active = true;
    loadLeaflet().then(L => {
      if (!active || !elementRef.current || mapRef.current) return;
      const map = L.map(elementRef.current, { scrollWheelZoom: false }).setView(BIHAR_CENTER, 8);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '&copy; OpenStreetMap contributors'
      }).addTo(map);
      map.on('click', event => pickHandlerRef.current(event.latlng.lat, event.latlng.lng, activeFieldRef.current));
      mapRef.current = map;
      layersRef.current = L.layerGroup().addTo(map);
      setReady(true);
      setTimeout(() => { if (active) map.invalidateSize(); }, 100);
    }).catch(() => {});
    return () => {
      active = false;
      if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; layersRef.current = null; }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current, L = window.L;
    if (!map || !L || !layersRef.current) return;
    layersRef.current.clearLayers();
    const points = [];
    if (pickupPoint) {
      const p = [pickupPoint.lat, pickupPoint.lon];
      layersRef.current.addLayer(L.marker(p).bindPopup('Pickup')); points.push(p);
    }
    if (dropPoint) {
      const p = [dropPoint.lat, dropPoint.lon];
      layersRef.current.addLayer(L.marker(p).bindPopup('Destination')); points.push(p);
    }
    if (routeGeometry?.length) layersRef.current.addLayer(L.polyline(routeGeometry, { color: '#087044', weight: 5, opacity: .85 }));
    if (points.length === 2) map.fitBounds(points, { padding: [28, 28] });
    else if (points.length === 1) map.setView(points[0], 13);
  }, [ready, pickupPoint?.lat, pickupPoint?.lon, dropPoint?.lat, dropPoint?.lon, routeGeometry]);

  return <div className="ry-map-canvas" ref={elementRef} aria-label="Pickup aur destination ka map" />;
}

export default function BiharRoutePicker({ booking, onChange }) {
  const [activeField, setActiveField] = useState('pickup');
  const [query, setQuery] = useState({ pickup: '', destination: '' });
  const [results, setResults] = useState({ pickup: [], destination: [] });
  const [searching, setSearching] = useState('');
  const [route, setRoute] = useState(null);
  const [message, setMessage] = useState('');
  const pickupPoint = booking.pickupLat != null && booking.pickupLon != null ? { lat: Number(booking.pickupLat), lon: Number(booking.pickupLon) } : null;
  const dropPoint = booking.destinationLat != null && booking.destinationLon != null ? { lat: Number(booking.destinationLat), lon: Number(booking.destinationLon) } : null;

  async function searchPlace(field) {
    const value = query[field].trim();
    if (value.length < 3) { setMessage('कम से कम 3 अक्षर लिखें।'); return; }
    setActiveField(field); setSearching(field); setMessage('जगह खोज रहे हैं…');
    try {
      const params = new URLSearchParams({ q: value, format: 'jsonv2', limit: '5', countrycodes: 'in', addressdetails: '1' });
      const response = await fetch('https://nominatim.openstreetmap.org/search?' + params.toString(), { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('Location search abhi available nahi hai.');
      const data = await response.json();
      setResults(current => ({ ...current, [field]: data }));
      setMessage(data.length ? 'नीचे से सही जगह चुनें।' : 'जगह नहीं मिली। दूसरा नाम या नजदीकी शहर लिखें।');
    } catch (error) { setMessage(error.message || 'Search fail ho gayi.'); }
    finally { setSearching(''); }
  }

  function choosePlace(field, place) {
    const name = place.display_name.split(',').slice(0, 4).join(', ');
    onChange(field, name);
    onChange(field === 'pickup' ? 'pickupLat' : 'destinationLat', Number(place.lat));
    onChange(field === 'pickup' ? 'pickupLon' : 'destinationLon', Number(place.lon));
    setResults(current => ({ ...current, [field]: [] }));
    setQuery(current => ({ ...current, [field]: '' }));
    setActiveField(field);
    setMessage('जगह map par set ho gayi.');
  }

  function mapPick(lat, lon, field) {
    onChange(field === 'pickup' ? 'pickupLat' : 'destinationLat', lat);
    onChange(field === 'pickup' ? 'pickupLon' : 'destinationLon', lon);
    setMessage(field === 'pickup' ? 'Map par pickup select hua.' : 'Map par destination select hua.');
  }

  useEffect(() => {
    let cancelled = false;
    async function getRoute() {
      setRoute(null);
      if (!pickupPoint || !dropPoint) return;
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${pickupPoint.lon},${pickupPoint.lat};${dropPoint.lon},${dropPoint.lat}?overview=full&geometries=geojson&steps=false`;
        const response = await fetch(url);
        if (!response.ok) throw new Error('Route service unavailable');
        const data = await response.json();
        if (cancelled) return;
        if (data.code !== 'Ok' || !data.routes?.length) { setRoute({ error: 'इस route के लिए सड़क का रास्ता नहीं मिला।' }); return; }
        const first = data.routes[0];
        setRoute({ distance: first.distance / 1000, duration: first.duration / 60, geometry: first.geometry.coordinates.map(([lon, lat]) => [lat, lon]) });
      } catch {
        if (!cancelled) setRoute({ error: 'अभी route नहीं मिल पाया। थोड़ी देर बाद फिर कोशिश करें।' });
      }
    }
    getRoute();
    return () => { cancelled = true; };
  }, [booking.pickupLat, booking.pickupLon, booking.destinationLat, booking.destinationLon]);

  return <section className="ry-route-picker" aria-label="Pickup aur destination map">
    <div className="ry-route-fields">
      <label><span><i className="ry-route-dot pickup-dot" /> कहाँ से जाना है?</span>
        <div className="ry-location-search"><input value={booking.pickup} onFocus={() => setActiveField('pickup')} onChange={e => { onChange('pickup', e.target.value); onChange('pickupLat', undefined); onChange('pickupLon', undefined); }} maxLength="180" required placeholder="गाँव, मोहल्ला या पता" /><input className="ry-location-query" value={query.pickup} onChange={e => setQuery(v => ({ ...v, pickup: e.target.value }))} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), searchPlace('pickup'))} placeholder="जगह खोजें…" aria-label="Pickup location search" /><button type="button" onClick={() => searchPlace('pickup')} disabled={searching === 'pickup'}>{searching === 'pickup' ? 'खोज…' : 'खोजें'}</button></div>
      </label>
      {results.pickup.length > 0 && <div className="ry-place-results">{results.pickup.map(place => <button type="button" key={place.place_id} onClick={() => choosePlace('pickup', place)}>{place.display_name}</button>)}</div>}
      <label><span><i className="ry-route-dot drop-dot" /> कहाँ जाना है?</span>
        <div className="ry-location-search"><input value={booking.destination} onFocus={() => setActiveField('destination')} onChange={e => { onChange('destination', e.target.value); onChange('destinationLat', undefined); onChange('destinationLon', undefined); }} maxLength="180" required placeholder="शहर या जगह का नाम" /><input className="ry-location-query" value={query.destination} onChange={e => setQuery(v => ({ ...v, destination: e.target.value }))} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), searchPlace('destination'))} placeholder="जगह खोजें…" aria-label="Destination location search" /><button type="button" onClick={() => searchPlace('destination')} disabled={searching === 'destination'}>{searching === 'destination' ? 'खोज…' : 'खोजें'}</button></div>
      </label>
      {results.destination.length > 0 && <div className="ry-place-results">{results.destination.map(place => <button type="button" key={place.place_id} onClick={() => choosePlace('destination', place)}>{place.display_name}</button>)}</div>}
    </div>
    <div className="ry-map-help"><b>Map par location set karein</b><span>पहले Pickup या Destination चुनें, फिर map पर tap करें।</span></div>
    <MapCanvas pickupPoint={pickupPoint} dropPoint={dropPoint} routeGeometry={route?.geometry} onMapPick={mapPick} activeField={activeField} />
    <div className="ry-map-legend"><span><i className="ry-route-dot pickup-dot" /> Pickup</span><span><i className="ry-route-dot drop-dot" /> Destination</span></div>
    {message && <p className="ry-map-message" role="status">{message}</p>}
    {route && <div className="ry-route-summary">{route.error ? <span>{route.error}</span> : <><b>{route.distance.toFixed(1)} km</b><span>लगभग {Math.round(route.duration)} मिनट</span><small>OSRM सड़क route का अनुमान; वास्तविक समय अलग हो सकता है।</small></>}</div>}
    <small className="ry-map-attribution">Map data © OpenStreetMap contributors · Search by Nominatim · Route by OSRM</small>
  </section>;
}


export function AdminBookingRouteMap({ booking }) {
  const pickupPoint = booking.pickup_lat != null && booking.pickup_lon != null
    ? { lat: Number(booking.pickup_lat), lon: Number(booking.pickup_lon) } : null;
  const dropPoint = booking.destination_lat != null && booking.destination_lon != null
    ? { lat: Number(booking.destination_lat), lon: Number(booking.destination_lon) } : null;
  const [route, setRoute] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function loadRoute() {
      setRoute(null);
      if (!pickupPoint || !dropPoint) return;
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${pickupPoint.lon},${pickupPoint.lat};${dropPoint.lon},${dropPoint.lat}?overview=full&geometries=geojson&steps=false`;
        const response = await fetch(url);
        if (!response.ok) throw new Error('Route service unavailable');
        const data = await response.json();
        if (cancelled) return;
        if (data.code !== 'Ok' || !data.routes?.length) {
          setRoute({ error: 'इस booking के लिए सड़क का route नहीं मिला।' });
          return;
        }
        const first = data.routes[0];
        setRoute({
          distance: first.distance / 1000,
          duration: first.duration / 60,
          geometry: first.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
        });
      } catch {
        if (!cancelled) setRoute({ error: 'Route service अभी उपलब्ध नहीं है; map पर saved points दिख रहे हैं।' });
      }
    }
    loadRoute();
    return () => { cancelled = true; };
  }, [booking.pickup_lat, booking.pickup_lon, booking.destination_lat, booking.destination_lon]);

  if (!pickupPoint || !dropPoint) return <p className="ry-map-message">इस पुरानी booking में map coordinates save नहीं हैं। Address: {booking.pickup} → {booking.destination}</p>;

  return <div className="admin-route-map">
    <MapCanvas pickupPoint={pickupPoint} dropPoint={dropPoint} routeGeometry={route?.geometry} />
    <div className="ry-route-summary">
      {route?.error ? <span>{route.error}</span> : route ? <>
        <b>{route.distance.toFixed(1)} km</b>
        <span>लगभग {Math.round(route.duration)} मिनट</span>
      </> : <span>सड़क का route लोड हो रहा है…</span>}
      <small>OSRM का अनुमान; वास्तविक दूरी और समय अलग हो सकते हैं।</small>
    </div>
    <small className="ry-map-attribution">Map data © OpenStreetMap contributors · Route by OSRM</small>
  </div>;
}
