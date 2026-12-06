import { useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { api } from '../services/api.js';
import { firebaseAuth, googleProvider, isFirebaseConfigured } from '../services/firebase.js';

function displayRideTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'समय उपलब्ध नहीं'
    : date.toLocaleString('hi-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function friendlyAuthError(error) {
  if (error?.code === 'auth/unauthorized-domain') {
    return 'Firebase Console में abhinavcse-er.github.io domain को Authorized domains में जोड़ें।';
  }
  if (error?.code === 'auth/popup-blocked') {
    return 'Popup block हो गया। दोबारा कोशिश करें या browser में popups allow करें।';
  }
  if (error?.code === 'auth/popup-closed-by-user') {
    return 'Google login cancel हो गया। दोबारा कोशिश करें।';
  }
  return error?.message || 'Google login पूरा नहीं हो पाया।';
}

export default function DriverPortal() {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [authReady, setAuthReady] = useState(!firebaseAuth);
  const [driver, setDriver] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!firebaseAuth) return undefined;

    let active = true;
    const unsubscribe = onAuthStateChanged(firebaseAuth, user => {
      if (!active) return;
      setFirebaseUser(user);
      setAuthReady(true);
    });

    getRedirectResult(firebaseAuth).catch(reason => {
      if (active && reason?.code !== 'auth/no-auth-event') {
        setError(friendlyAuthError(reason));
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  async function loadDriver(user, showLoading = true) {
    if (!user) return;
    if (showLoading) setBusy(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const [profile, assigned] = await Promise.all([
        api('/api/driver/me', {}, token),
        api('/api/driver/bookings', {}, token),
      ]);
      setDriver(profile.driver);
      setBookings(assigned.bookings || []);
    } catch (reason) {
      setDriver(null);
      setBookings([]);
      setError(reason.message || 'Driver account verify nahi ho paya.');
    } finally {
      if (showLoading) setBusy(false);
    }
  }

  useEffect(() => {
    if (firebaseUser) {
      loadDriver(firebaseUser);
    } else {
      setDriver(null);
      setBookings([]);
      setError('');
      setNotice('');
    }
  }, [firebaseUser]);

  async function login() {
    setError('');
    setNotice('');

    // Google blocks OAuth from embedded Android WebViews. Ask the native
    // wrapper to open the same Driver workspace in the system browser.
    if (window.ReactNativeWebView?.postMessage) {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'RIDEYOU_OPEN_DRIVER_LOGIN_IN_BROWSER',
      }));
      setNotice('Google login ke liye supported browser khul raha hai.');
      return;
    }
    if (!firebaseAuth || !isFirebaseConfigured) {
      setError('Firebase configuration missing hai. App Admin ko Firebase project setup karna hoga.');
      return;
    }

    setBusy(true);
    try {
      await signInWithPopup(firebaseAuth, googleProvider);
      setNotice('Google login successful. Driver account verify ho raha hai.');
    } catch (reason) {
      if (reason?.code === 'auth/popup-blocked' || reason?.code === 'auth/operation-not-supported-in-this-environment') {
        try {
          await signInWithRedirect(firebaseAuth, googleProvider);
          return;
        } catch (redirectError) {
          setError(friendlyAuthError(redirectError));
        }
      } else {
        setError(friendlyAuthError(reason));
      }
    } finally {
      setBusy(false);
    }
  }

  async function updateTrip(booking, status) {
    if (!firebaseUser) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const token = await firebaseUser.getIdToken();
      await api('/api/driver/bookings/' + booking.id + '/status', {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }, token);
      await loadDriver(firebaseUser, false);
      setNotice(status === 'started' ? 'Trip start mark ho gayi.' : 'Trip complete mark ho gayi.');
    } catch (reason) {
      setError(reason.message || 'Trip status update nahi ho paya.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (firebaseAuth) await signOut(firebaseAuth);
    setDriver(null);
    setBookings([]);
    setError('');
    setNotice('');
  }

  const accessDenied = Boolean(firebaseUser && !driver && !busy && error);

  return <div className="account-panel driver-portal">
    <div className="panel-title">
      <div>
        <span className="panel-kicker">DRIVER WORKSPACE</span>
        <h3>{driver ? 'Driver Dashboard' : 'Driver Login'}</h3>
        <p>{driver ? 'Apni assigned rides dekhein aur trip status update karein.' : 'Admin se registered Google account se login karein.'}</p>
      </div>
      <span className="panel-icon">🚘</span>
    </div>

    {error && <div className="notice error" role="alert">{error}</div>}
    {notice && <div className="notice success" role="status">{notice}</div>}

    {!firebaseUser ? <div className="owner-form driver-login-form">
      {!isFirebaseConfigured && <div className="notice error">Firebase project configuration abhi add nahi hui hai.</div>}
      <button className="submit" type="button" onClick={login} disabled={busy || !authReady || !isFirebaseConfigured}>
        {busy ? 'कृपया रुकें…' : 'Google से Driver Login'} <span>↗</span>
      </button>
      <p className="account-helper">पहले Admin आपके Gmail को Driver account में register करेगा। Login के लिए password या OTP नहीं चाहिए।</p>
    </div> : <div className="driver-dashboard">
      {busy && !driver ? <div className="empty">Google account verify ho raha hai…</div> : driver ? <>
        <div className="customer-account-bar">
          <div><small>DRIVER ACCOUNT</small><strong>{driver.fullName}</strong><span>{driver.phone} · {driver.email}</span></div>
          <button className="mini" type="button" onClick={logout}>Logout</button>
        </div>
        <div className="customer-booking-heading">
          <div><b>मेरी assigned rides</b><small>{bookings.length} active trip(s)</small></div>
          <button className="mini" type="button" disabled={busy} onClick={() => loadDriver(firebaseUser)}>Refresh</button>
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
        <div className="empty">
          {accessDenied
            ? 'इस Gmail को Admin ने Driver के रूप में register नहीं किया है। Admin से यही Gmail जोड़ने को कहें।'
            : 'Driver profile load हो रहा है…'}
        </div>
        <button className="mini" type="button" onClick={logout}>दूसरे Google account से लॉगइन करें</button>
      </div>}
    </div>}
  </div>;
}
