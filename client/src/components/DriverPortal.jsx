import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

function displayRideTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'समय उपलब्ध नहीं'
    : date.toLocaleString('hi-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
}

export default function DriverPortal() {
  const [driverToken, setDriverToken] = useState(() => localStorage.getItem('rideyou_driver_token') || '');
  const [loginDetails, setLoginDetails] = useState({ phone: '', key: '' });
  const [driver, setDriver] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadDriver(token, showLoading = true) {
    if (!token) return;
    if (showLoading) setBusy(true);
    setError('');
    try {
      const [profile, assigned] = await Promise.all([
        api('/api/driver/me', {}, token),
        api('/api/driver/bookings', {}, token),
      ]);
      setDriver(profile.driver);
      setBookings(assigned.bookings || []);
    } catch (reason) {
      localStorage.removeItem('rideyou_driver_token');
      setDriverToken('');
      setDriver(null);
      setBookings([]);
      setError(reason.message || 'Driver account verify nahi ho paya. Dobara Key se login karein.');
    } finally {
      if (showLoading) setBusy(false);
    }
  }

  useEffect(() => {
    const saved = localStorage.getItem('rideyou_driver_token');
    if (saved) loadDriver(saved);
  }, []);

  async function login(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api('/api/driver/login', {
        method: 'POST',
        body: JSON.stringify(loginDetails),
      });
      localStorage.setItem('rideyou_driver_token', result.token);
      setDriverToken(result.token);
      setLoginDetails({ phone: '', key: '' });
      await loadDriver(result.token, false);
      setNotice('Driver login successful.');
    } catch (reason) {
      setError(reason.message || 'Mobile number ya RideYou Key sahi nahi hai.');
    } finally { setBusy(false); }
  }

  async function updateTrip(booking, status) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api('/api/driver/bookings/' + booking.id + '/status', {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }, driverToken);
      await loadDriver(driverToken, false);
      setNotice(status === 'started' ? 'Trip start mark ho gayi.' : 'Trip complete mark ho gayi.');
    } catch (reason) {
      setError(reason.message || 'Trip status update nahi ho paya.');
    } finally { setBusy(false); }
  }

  async function logout() {
    try { await api('/api/driver/logout', { method: 'POST' }, driverToken); } catch {}
    localStorage.removeItem('rideyou_driver_token');
    setDriverToken('');
    setDriver(null);
    setBookings([]);
    setError('');
    setNotice('');
  }

  return <div className="account-panel driver-portal">
    <div className="panel-title">
      <div>
        <span className="panel-kicker">DRIVER WORKSPACE</span>
        <h3>{driver ? 'Driver Dashboard' : 'Driver Login'}</h3>
        <p>{driver ? 'Apni assigned rides dekhein aur trip status update karein.' : 'Admin se mila mobile number aur RideYou Key enter karein.'}</p>
      </div>
      <span className="panel-icon">🚘</span>
    </div>

    {error && <div className="notice error" role="alert">{error}</div>}
    {notice && <div className="notice success" role="status">{notice}</div>}

    {!driver ? <form className="owner-form driver-login-form" onSubmit={login}>
      <label>Mobile number<input value={loginDetails.phone} onChange={e => setLoginDetails(v => ({ ...v, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} required pattern="[6-9][0-9]{9}" maxLength="10" inputMode="numeric" autoComplete="tel" placeholder="Registered 10-digit mobile"/></label>
      <label>6-digit hexadecimal Key<input value={loginDetails.key} onChange={e => setLoginDetails(v => ({ ...v, key: e.target.value.replace(/[^0-9a-f]/gi, '').toUpperCase().slice(0, 6) }))} required minLength="6" maxLength="6" pattern="[0-9A-Fa-f]{6}" autoCapitalize="characters" autoComplete="off" placeholder="e.g. A3F09C"/></label>
      <button className="submit" type="submit" disabled={busy}>{busy ? 'कृपया रुकें…' : 'Driver Login'} <span>↗</span></button>
      <p className="account-helper">Driver account Admin banata hai. Key bhoolne par Admin/Booking Manager se sampark karein.</p>
    </form> : <div className="driver-dashboard">
      <div className="customer-account-bar">
        <div><small>DRIVER ACCOUNT</small><strong>{driver.fullName}</strong><span>{driver.phone}</span></div>
        <button className="mini" type="button" onClick={logout}>Logout</button>
      </div>
      <div className="customer-booking-heading">
        <div><b>मेरी assigned rides</b><small>{bookings.length} active trip(s)</small></div>
        <button className="mini" type="button" disabled={busy} onClick={() => loadDriver(driverToken)}>Refresh</button>
      </div>
      {bookings.length ? bookings.map(booking => <article className="ride-card customer-ride driver-trip-card" key={booking.id}>
        <div className="ride-card-head"><span className="panel-kicker">{booking.reference}</span><span className="ride-status">{booking.status === 'started' ? 'Trip चल रही है' : 'नई assigned ride'}</span></div>
        <strong>{booking.pickup} <span>→</span> {booking.destination}</strong>
        <div className="customer-ride-meta"><span>{displayRideTime(booking.ride_at)}</span><span>{booking.passengers} passenger(s)</span><span>{booking.trip_type}</span></div>
        {booking.vehicles && <p className="assigned">गाड़ी: {booking.vehicles.vehicle_name} · {booking.vehicles.registration_number}</p>}
        <button className="submit driver-trip-action" type="button" disabled={busy} onClick={() => updateTrip(booking, booking.status === 'assigned' ? 'started' : 'completed')}>
          {booking.status === 'assigned' ? 'यात्रा शुरू करें' : 'यात्रा पूरी करें'}
        </button>
      </article>) : <div className="empty customer-empty">अभी कोई active ride assign नहीं हुई है। नई booking मिलने पर यहाँ दिखेगी।</div>}
    </div>}
  </div>;
}
