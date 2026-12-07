import Icon from '../Icon.jsx';
import { useState } from 'react';
import { formatDate, money } from '../../utils/format.js';

export default function CustomerPortal(props) {
  const {
    customerToken, customerBookings, customerBusy, customerError, customerUser,
    logoutCustomer, loadCustomerBookings, acceptCustomerQuote, reference,
    customerMode, setCustomerMode, customerRegistration, setCustomerRegistration,
    registerCustomer, loginCustomer, issuedCustomerKey,
  } = props;
  const [loginDetails, setLoginDetails] = useState({ phone: '', key: '' });
  const [formError, setFormError] = useState('');
  const [formBusy, setFormBusy] = useState(false);

  async function submitRegister(event) {
    event.preventDefault();
    setFormError('');
    setFormBusy(true);
    try {
      const result = await registerCustomer(customerRegistration);
      if (result?.ok) setCustomerRegistration({ name: '', phone: '' });
    } finally { setFormBusy(false); }
  }

  async function submitLogin(event) {
    event.preventDefault();
    setFormError('');
    setFormBusy(true);
    try {
      const result = await loginCustomer(loginDetails);
      if (result?.ok) setLoginDetails({ phone: '', key: '' });
    } finally { setFormBusy(false); }
  }

  const switchMode = mode => {
    setCustomerMode(mode);
    setFormError('');
    setLoginDetails({ phone: '', key: '' });
    setCustomerRegistration({ name: '', phone: '' });
  };

  return <div className="account-panel customer-portal">
    <div className="panel-title">
      <div>
        <span className="panel-kicker">CUSTOMER ACCOUNT</span>
        <h3>{customerToken ? 'Aapki bookings' : customerMode === 'register' ? 'Naya customer account' : 'RideYou Key se login'}</h3>
        <p>{customerToken ? 'Aapki bookings aur fare updates yahan milenge.' : 'Email, password ya OTP ki zaroorat nahi hai.'}</p>
      </div>
      <span className="panel-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/></svg></span>
    </div>

    {customerToken ? <>
      {issuedCustomerKey && <div className="notice success" role="status">
        <b>Aapki nayi RideYou Key — ise abhi note kar lein</b>
        <strong className="access-key-value">{issuedCustomerKey}</strong>
        <small>Yeh Key dobara nahi dikhayi jayegi. Bhoolne par Admin se reset karwa sakte hain.</small>
      </div>}
      <div className="customer-account-bar">
        <div><small>LOGGED IN AS</small><strong>{customerUser?.name || 'RideYou Customer'}</strong><span>{customerUser?.phone || 'Customer account'}</span></div>
        <button className="mini" type="button" onClick={logoutCustomer}>Logout</button>
      </div>
      {reference && <div className="notice success">New booking request: <strong>{reference}</strong></div>}
      <div className="customer-booking-heading">
        <div><b>Booking history</b><small>{customerBookings.length} saved {customerBookings.length === 1 ? 'journey' : 'journeys'}</small></div>
        <button className="mini" type="button" onClick={() => loadCustomerBookings()} disabled={customerBusy}>{customerBusy ? 'Loading…' : 'Refresh'}</button>
      </div>
      {customerError && <div className="notice error">{customerError}</div>}
      {customerBookings.length ? customerBookings.map(item => <article className="ride-card customer-ride" key={item.reference}>
        <div className="ride-card-head"><span className="panel-kicker">{item.reference}</span><span className="ride-status">{item.status}</span></div>
        <strong>{item.pickup} <span><Icon name="arrow" size={15}/></span> {item.destination}</strong>
        <div className="customer-ride-meta"><span>{formatDate(item.ride_at)}</span><span>{item.passengers} passenger(s)</span><span>{item.trip_type}</span></div>
        {item.quoted_fare != null && <><b className="customer-fare">{money(item.quoted_fare)}</b>{item.status === 'quoted' && <button className="mini primary" type="button" onClick={() => acceptCustomerQuote(item.reference)}>Accept fare & confirm</button>}</>}
        {item.pickupOtp && <div className="customer-trip-otp">
          <div><span className="trip-otp-icon" aria-hidden="true"><Icon name="check" size={16}/></span><div><b>Pickup OTP</b><small>Driver ko pickup par batayein · valid till {formatDate(item.pickupOtpExpiresAt)}</small></div></div>
          <strong aria-label="Pickup one-time password">{item.pickupOtp}</strong>
        </div>}
        {item.completionOtp && <div className="customer-trip-otp completion">
          <div><span className="trip-otp-icon" aria-hidden="true"><Icon name="check" size={16}/></span><div><b>Trip completion OTP</b><small>Destination pahunchne par Driver ko batayein · valid till {formatDate(item.completionOtpExpiresAt)}</small></div></div>
          <strong aria-label="Trip completion one-time password">{item.completionOtp}</strong>
        </div>}
        {item.vehicles && <small>Vehicle: {item.vehicles.vehicle_name} · {item.vehicles.registration_number}</small>}
        {item.drivers && <small>Driver: {item.drivers.full_name}</small>}
      </article>) : <div className="empty customer-empty">{customerBusy ? 'Aapki bookings load ho rahi hain.' : 'Abhi koi booking nahi hai. Pehli ride book karte hi yahan dikh jayegi.'}</div>}
    </> : <>
      <div className="auth-mode-switch" role="tablist" aria-label="Customer account action">
        <button type="button" className={customerMode === 'register' ? 'active' : ''} onClick={() => switchMode('register')}>Naya account</button>
        <button type="button" className={customerMode === 'login' ? 'active' : ''} onClick={() => switchMode('login')}>Key se login</button>
      </div>
      {customerMode === 'register' ? <form className="owner-form customer-login-form" onSubmit={submitRegister}>
        <label>Aapka naam<input value={customerRegistration.name} onChange={e => setCustomerRegistration(v => ({ ...v, name: e.target.value }))} required minLength="2" maxLength="80" autoComplete="name" placeholder="Poora naam"/></label>
        <label>Mobile number<input value={customerRegistration.phone} onChange={e => setCustomerRegistration(v => ({ ...v, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} required pattern="[6-9][0-9]{9}" inputMode="numeric" autoComplete="tel" placeholder="10 digit mobile number"/></label>
        {(formError || customerError) && <div className="notice error" role="alert">{formError || customerError}</div>}
        <button className="submit" disabled={formBusy || customerBusy}>{formBusy || customerBusy ? 'Please wait…' : 'Account banayein aur Key paayein'} <span><Icon name="arrow" size={17}/></span></button>
        <p className="account-helper">Account bante hi aapki unique RideYou Key screen par milegi. Use sambhal kar rakhein.</p>
      </form> : <form className="owner-form customer-login-form" onSubmit={submitLogin}>
        <label>Mobile number<input value={loginDetails.phone} onChange={e => setLoginDetails(v => ({ ...v, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} required pattern="[6-9][0-9]{9}" inputMode="numeric" autoComplete="tel" placeholder="Registered mobile number"/></label>
        <label>6-digit hexadecimal Key<input value={loginDetails.key} onChange={e => setLoginDetails(v => ({ ...v, key: e.target.value.replace(/[^0-9a-f]/gi, '').toUpperCase().slice(0, 6) }))} required minLength="6" maxLength="6" pattern="[0-9A-Fa-f]{6}" autoCapitalize="characters" autoComplete="off" placeholder="e.g. A3F09C"/></label>
        {(formError || customerError) && <div className="notice error" role="alert">{formError || customerError}</div>}
        <button className="submit" disabled={formBusy || customerBusy}>{formBusy || customerBusy ? 'Please wait…' : 'Login karein'} <span><Icon name="arrow" size={17}/></span></button>
        <p className="account-helper">RideYou Key bhool gaye? Admin/Booking Manager se sampark karein. Verification ke baad nayi Key milegi.</p>
      </form>}
    </>}
  </div>;
}
