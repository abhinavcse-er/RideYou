import Icon from './Icon.jsx';
import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

function displayRideTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'समय उपलब्ध नहीं' : date.toLocaleString('hi-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
}
function MapLink({label,place,lat,lon}) {
  const query = lat != null && lon != null && Number.isFinite(Number(lat)) && Number.isFinite(Number(lon)) ? lat + ',' + lon : place;
  return <a className="driver-map-link" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(query||'')} target="_blank" rel="noreferrer"><Icon name="map" size={16}/>{label}</a>;
}
function TripIcon({type}) {
  const paths = {
    car: <><path d="m5 11 1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11"/><path d="M3 11h18v7H3zM6 18v2m12-2v2M6 14h.01M18 14h.01"/></>,
    user: <><circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    phone: <><rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M10 18.5h4"/></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></>,
  };
  return <svg className="driver-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[type]||paths.car}</svg>;
}

export default function DriverPortal() {
  const [driverToken, setDriverToken] = useState(() => localStorage.getItem('rideyou_driver_token') || '');
  const [loginDetails, setLoginDetails] = useState({ phone: '', key: '' });
  const [driver, setDriver] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [otpInputs, setOtpInputs] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadDriver(token, showLoading = true) {
    if (!token) return;
    if (showLoading) setBusy(true);
    setError('');
    try {
      const [profile, assigned] = await Promise.all([api('/api/driver/me', {}, token), api('/api/driver/bookings', {}, token)]);
      setDriver(profile.driver);
      setBookings(assigned.bookings || []);
    } catch (reason) {
      localStorage.removeItem('rideyou_driver_token');
      setDriverToken('');
      setDriver(null);
      setBookings([]);
      setError(reason.message || 'Driver account verify nahi ho paya. Dobara Key se login karein.');
    } finally { if (showLoading) setBusy(false); }
  }

  useEffect(() => {
    const saved = localStorage.getItem('rideyou_driver_token');
    if (saved) loadDriver(saved);
  }, []);
  useEffect(() => {
    if (!driverToken) return;
    const timer = setInterval(() => loadDriver(driverToken, false), 15000);
    return () => clearInterval(timer);
  }, [driverToken]);

  async function login(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const result = await api('/api/driver/login', { method: 'POST', body: JSON.stringify(loginDetails) });
      localStorage.setItem('rideyou_driver_token', result.token);
      setDriverToken(result.token); setLoginDetails({ phone: '', key: '' });
      await loadDriver(result.token, false);
      setNotice('Driver login successful.');
    } catch (reason) { setError(reason.message || 'Mobile number ya RideYou Key sahi nahi hai.'); }
    finally { setBusy(false); }
  }

  async function requestOtp(booking, stage) {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api('/api/driver/bookings/' + booking.id + '/otp/request', { method: 'POST', body: JSON.stringify({ stage }) }, driverToken);
      setNotice(result.message || 'OTP request sent.');
      await loadDriver(driverToken, false);
    } catch (reason) { setError(reason.message || 'OTP request nahi ho payi.'); }
    finally { setBusy(false); }
  }

  async function verifyOtp(booking, stage) {
    const key = booking.id + ':' + stage;
    const code = otpInputs[key] || '';
    if (!/^\d{4}$/.test(code)) { setError('4-digit OTP enter karein.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api('/api/driver/bookings/' + booking.id + '/otp/verify', { method: 'POST', body: JSON.stringify({ stage, code }) }, driverToken);
      setOtpInputs(value => ({ ...value, [key]: '' }));
      setNotice(result.message || 'OTP verified successfully.');
      await loadDriver(driverToken, false);
    } catch (reason) { setError(reason.message || 'OTP verify nahi ho paya.'); }
    finally { setBusy(false); }
  }

  async function logout() {
    try { await api('/api/driver/logout', { method: 'POST' }, driverToken); } catch {}
    localStorage.removeItem('rideyou_driver_token');
    setDriverToken(''); setDriver(null); setBookings([]); setOtpInputs({}); setError(''); setNotice('');
  }

  return <div className="account-panel driver-portal">
    <div className="panel-title driver-panel-heading">
      <div><span className="panel-kicker">DRIVER WORKSPACE</span><h3>{driver ? 'Driver Dashboard' : 'Driver Login'}</h3><p>{driver ? 'Assigned trip, customer details aur OTP verification yahan manage karein.' : 'Admin se mila mobile number aur RideYou Key enter karein.'}</p></div>
      <span className="driver-panel-mark"><TripIcon type="car"/></span>
    </div>
    {error && <div className="notice error" role="alert">{error}</div>}
    {notice && <div className="notice success" role="status">{notice}</div>}

    {!driver ? <form className="owner-form driver-login-form" onSubmit={login}>
      <label>Mobile number<input value={loginDetails.phone} onChange={e => setLoginDetails(v => ({ ...v, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} required pattern="[6-9][0-9]{9}" maxLength="10" inputMode="numeric" autoComplete="tel" placeholder="Registered 10-digit mobile"/></label>
      <label>6-digit hexadecimal Key<input value={loginDetails.key} onChange={e => setLoginDetails(v => ({ ...v, key: e.target.value.replace(/[^0-9a-f]/gi, '').toUpperCase().slice(0, 6) }))} required minLength="6" maxLength="6" pattern="[0-9A-Fa-f]{6}" autoCapitalize="characters" autoComplete="off" placeholder="e.g. A3F09C"/></label>
      <button className="submit" type="submit" disabled={busy}>{busy ? 'कृपया रुकें…' : 'Driver Login'} <span><Icon name="arrow" size={17}/></span></button>
      <p className="account-helper">Driver account Admin banata hai. Key bhoolne par Admin se sampark karein.</p>
    </form> : <div className="driver-dashboard">
      <div className="customer-account-bar driver-account-bar">
        <div><small>DRIVER ACCOUNT</small><strong>{driver.fullName}</strong><span>{driver.phone}</span></div>
        <button className="mini" type="button" onClick={logout}>Logout</button>
      </div>
      <div className="customer-booking-heading"><div><b>मेरी assigned rides</b><small>{bookings.length} active trip(s)</small></div><button className="mini" type="button" disabled={busy} onClick={() => loadDriver(driverToken)}>Refresh</button></div>
      {bookings.length ? bookings.map(booking => {
        const stage = booking.status === 'assigned' ? 'pickup' : 'customer_completion';
        const otpKey = booking.id + ':' + stage;
        return <article className="ride-card customer-ride driver-trip-card" key={booking.id}>
          <div className="driver-trip-top"><span className="panel-kicker">{booking.reference}</span><span className={'status-pill '+booking.status}>{booking.status === 'started' ? 'Trip running' : 'Assigned'}</span></div>
          <div className="driver-trip-route">
            <div><span className="driver-route-dot pickup"></span><div><small>PICKUP LOCATION</small><strong>{booking.pickup}</strong></div></div>
            <div className="driver-route-line"></div>
            <div><span className="driver-route-dot destination"></span><div><small>DESTINATION</small><strong>{booking.destination}</strong></div></div>
          </div>
          <div className="driver-map-actions"><MapLink label="Pickup map" place={booking.pickup} lat={booking.pickup_lat} lon={booking.pickup_lon}/><MapLink label="Destination map" place={booking.destination} lat={booking.destination_lat} lon={booking.destination_lon}/></div>
          <div className="driver-detail-grid">
            <div><TripIcon type="user"/><span><small>CUSTOMER</small><b>{booking.customer_name || 'Customer'}</b></span></div>
            <div><TripIcon type="phone"/><span><small>PHONE</small><a href={'tel:'+booking.customer_phone}>{booking.customer_phone || 'Not available'}</a></span></div>
            <div><TripIcon type="car"/><span><small>VEHICLE</small><b>{booking.vehicles?.vehicle_name || 'Vehicle'} · {booking.vehicles?.registration_number || ''}</b></span></div>
            <div><TripIcon type="pin"/><span><small>PICKUP TIME</small><b>{displayRideTime(booking.ride_at)}</b></span></div>
          </div>
          {booking.status === 'assigned' && <section className="driver-otp-panel">
            <div className="driver-otp-copy"><span className="driver-otp-symbol"><TripIcon type="shield"/></span><div><b>Pickup verification</b><small>Customer ke Dashboard par OTP bhejein. Customer se 4-digit code lekar enter karein.</small></div></div>
            <button type="button" className="submit driver-otp-request" disabled={busy} onClick={() => requestOtp(booking, 'pickup')}>Request pickup OTP</button>
            <div className="driver-otp-entry"><input aria-label="Pickup OTP" inputMode="numeric" autoComplete="one-time-code" maxLength="4" placeholder="4-digit pickup OTP" value={otpInputs[otpKey] || ''} onChange={e => setOtpInputs(v => ({ ...v, [otpKey]: e.target.value.replace(/\D/g, '').slice(0, 4) }))}/><button type="button" className="mini primary" disabled={busy || (otpInputs[otpKey] || '').length !== 4} onClick={() => verifyOtp(booking, 'pickup')}>Verify & start</button></div>
          </section>}
          {booking.status === 'started' && <section className="driver-otp-panel">
            <div className="driver-otp-copy"><span className="driver-otp-symbol"><TripIcon type="shield"/></span><div><b>Trip completion verification</b><small>Destination par customer ke Dashboard se alag OTP lekar verify karein.</small></div></div>
            <button type="button" className="submit driver-otp-request" disabled={busy} onClick={() => requestOtp(booking, 'customer_completion')}>Request completion OTP</button>
            <div className="driver-otp-entry"><input aria-label="Customer completion OTP" inputMode="numeric" autoComplete="one-time-code" maxLength="4" placeholder="4-digit completion OTP" value={otpInputs[otpKey] || ''} onChange={e => setOtpInputs(v => ({ ...v, [otpKey]: e.target.value.replace(/\D/g, '').slice(0, 4) }))}/><button type="button" className="mini primary" disabled={busy || (otpInputs[otpKey] || '').length !== 4} onClick={() => verifyOtp(booking, 'customer_completion')}>Verify completion</button></div>
            {!booking.adminOtp && <button type="button" className="mini" disabled={busy} onClick={() => requestOtp(booking, 'admin_completion')}>Request / renew Admin OTP</button>}
            {booking.adminOtp && <div className="driver-admin-otp"><div><b><TripIcon type="shield"/> Admin final OTP</b><small>Yeh code Admin ko batayein. Admin apne panel mein enter karke trip complete karega.</small></div><strong>{booking.adminOtp}</strong></div>}
          </section>}
          <div className="driver-trip-foot"><span>{booking.passengers} passenger(s) · {booking.trip_type}</span><span>OTP valid for 12 hours</span></div>
        </article>;
      }) : <div className="empty customer-empty">Abhi koi active ride assign nahi hui hai. Nayi booking milte hi yahan details dikhenge.</div>}
    </div>}
  </div>;
}
