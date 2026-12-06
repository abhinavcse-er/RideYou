import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

function displayRideTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'समय उपलब्ध नहीं'
    : date.toLocaleString('hi-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function DriverPortal({ authClient, session }) {
  const [driverSession, setDriverSession] = useState(null);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [driver, setDriver] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const activeSession = driverSession || session;
  const accessToken = activeSession?.access_token || '';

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
    } catch (e) {
      setDriver(null);
      setBookings([]);
      setError(e.message || 'Driver account verify nahi ho paya.');
    } finally {
      if (showLoading) setBusy(false);
    }
  }

  useEffect(() => {
    if (accessToken) loadDriver(accessToken);
    else {
      setDriver(null);
      setBookings([]);
      setError('');
    }
  }, [accessToken]);

  async function login(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!authClient) {
      setError('Driver login service abhi configure nahi hai.');
      return;
    }
    const digits = phone.replace(/\D/g, '').slice(0, 10);
    if (!/^[6-9][0-9]{9}$/.test(digits)) {
      setError('Valid 10-digit mobile number enter karein.');
      return;
    }
    if (!password) {
      setError('Admin se mila password enter karein.');
      return;
    }
    setBusy(true);
    try {
      const { data, error: authError } = await authClient.auth.signInWithPassword({
        phone: '+91' + digits,
        password,
      });
      if (authError) throw authError;
      if (!data.session?.access_token) throw new Error('Driver login session nahi mila.');
      setDriverSession(data.session);
      setPassword('');
      setNotice('Login successful. Driver details load ho rahi hain.');
    } catch (e) {
      setError('Mobile number ya password sahi nahi hai.');
    } finally {
      setBusy(false);
    }
  }

  async function updateTrip(booking, status) {
    if (!accessToken) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api('/api/driver/bookings/' + booking.id + '/status', {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }, accessToken);
      await loadDriver(accessToken, false);
      setNotice(status === 'started' ? 'Trip start mark ho gayi.' : 'Trip complete mark ho gayi.');
    } catch (e) {
      setError(e.message || 'Trip status update nahi ho paya.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (authClient) await authClient.auth.signOut();
    setDriverSession(null);
    setDriver(null);
    setBookings([]);
    setPhone('');
    setPassword('');
    setError('');
    setNotice('');
  }

  return <div className="account-panel driver-portal">
    <div className="panel-title">
      <div>
        <span className="panel-kicker">DRIVER WORKSPACE</span>
        <h3>{driver ? 'Driver Dashboard' : 'Driver Login'}</h3>
        <p>{driver ? 'Apni assigned rides dekhein aur trip status update karein.' : 'Admin se mila mobile number aur password daal kar login karein.'}</p>
      </div>
      <span className="panel-icon">🚘</span>
    </div>

    {error && <div className="notice error" role="alert">{error}</div>}
    {notice && <div className="notice success" role="status">{notice}</div>}

    {!accessToken ? <form className="owner-form driver-login-form" onSubmit={login}>
      <label>मोबाइल नंबर
        <input type="tel" value={phone} onChange={event => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))} required minLength="10" maxLength="10" inputMode="numeric" autoComplete="tel" placeholder="10 अंकों का मोबाइल नंबर" />
      </label>
      <label>Admin द्वारा दिया गया password
        <input type="password" value={password} onChange={event => setPassword(event.target.value)} required autoComplete="current-password" placeholder="अपना Driver password लिखें" />
      </label>
      <button className="submit" disabled={busy}>
        {busy ? 'कृपया रुकें…' : 'ड्राइवर लॉगिन'} <span>↗</span>
      </button>
      <p className="account-helper">Email या OTP की जरूरत नहीं। नया Driver account सिर्फ Admin बना सकता है।</p>
    </form> : <div className="driver-dashboard">
      {busy && !driver ? <div className="empty">Driver profile check ho raha hai…</div> : driver ? <>
        <div className="customer-account-bar">
          <div><small>DRIVER ACCOUNT</small><strong>{driver.fullName}</strong><span>{driver.phone}</span></div>
          <button className="mini" type="button" onClick={logout}>Logout</button>
        </div>
        <div className="customer-booking-heading">
          <div><b>मेरी assigned rides</b><small>{bookings.length} active trip(s)</small></div>
          <button className="mini" type="button" disabled={busy} onClick={() => loadDriver(accessToken)}>Refresh</button>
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
      </> : <div className="driver-access-denied">
        <div className="empty">यह Supabase session किसी active और verified Driver account से जुड़ा नहीं है।</div>
        <button className="mini" type="button" onClick={logout}>दूसरे Driver account से लॉगइन करें</button>
      </div>}
    </div>}
  </div>;
}
