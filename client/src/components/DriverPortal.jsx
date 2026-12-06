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
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('email');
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

  async function sendCode(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!authClient) {
      setError('Driver login service abhi configure nahi hai.');
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Valid driver email enter karein.');
      return;
    }
    setBusy(true);
    try {
      const emailRedirectTo = new URL(import.meta.env.BASE_URL || '/', window.location.origin).toString();
      const { error: authError } = await authClient.auth.signInWithOtp({
        email: cleanEmail,
        options: { shouldCreateUser: false, emailRedirectTo },
      });
      if (authError) throw authError;
      setEmail(cleanEmail);
      setStep('code');
      setNotice('Agar email Driver account ke saath registered hai, verification code bhej diya gaya hai.');
    } catch (e) {
      setError(e.message || 'Login code send nahi ho paya.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event) {
    event.preventDefault();
    if (!authClient) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { data, error: authError } = await authClient.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: code.trim(),
        type: 'email',
      });
      if (authError) throw authError;
      if (!data.session?.access_token) throw new Error('Driver login session nahi mila.');
      setDriverSession(data.session);
      setStep('email');
      setCode('');
      setNotice('Login verify ho gaya. Driver details load ho rahi hain.');
    } catch (e) {
      setError(e.message || 'Verification code galat ya expire ho gaya.');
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
    setEmail('');
    setCode('');
    setStep('email');
    setError('');
    setNotice('');
  }

  return <div className="account-panel driver-portal">
    <div className="panel-title">
      <div>
        <span className="panel-kicker">DRIVER WORKSPACE</span>
        <h3>{driver ? 'Driver Dashboard' : 'Driver Login'}</h3>
        <p>{driver ? 'Apni assigned rides dekhein aur trip status update karein.' : 'Sirf Admin se mile Driver account ke registered email se login karein.'}</p>
      </div>
      <span className="panel-icon">🚘</span>
    </div>

    {error && <div className="notice error" role="alert">{error}</div>}
    {notice && <div className="notice success" role="status">{notice}</div>}

    {!accessToken ? <form className="owner-form driver-login-form" onSubmit={step === 'email' ? sendCode : verifyCode}>
      <label>Driver email address
        <input type="email" value={email} onChange={event => setEmail(event.target.value)} required maxLength="254" autoComplete="email" placeholder="driver@example.com" />
      </label>
      {step === 'code' && <label>Email par aaya verification code
        <input value={code} onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 8))} required inputMode="numeric" autoComplete="one-time-code" placeholder="Code enter karein" />
      </label>}
      <button className="submit" disabled={busy}>
        {busy ? 'कृपया रुकें…' : step === 'email' ? 'Driver login code भेजें' : 'Code verify करके login करें'} <span>↗</span>
      </button>
      <p className="account-helper">Driver account Admin द्वारा पहले से बनाया और verify किया होना चाहिए। नया Driver account यहाँ से नहीं बनेगा।</p>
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
        <div className="empty">यह email किसी active और verified Driver profile से जुड़ा नहीं है। Admin से अपना Driver account link और activate करवाएँ।</div>
        <button className="mini" type="button" onClick={logout}>दूसरे Driver email से लॉगइन करें</button>
      </div>}
    </div>}
  </div>;
}
