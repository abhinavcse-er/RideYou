import { formatDate,money } from '../../utils/format.js';

export default function CustomerPortal(props){
 const {customerToken,customerBookings,customerBusy,customerError,customerUser,logoutCustomer,loadCustomerBookings,acceptCustomerQuote,reference,customerMode,setCustomerMode,customerRegistration,setCustomerRegistration,authEmail,setAuthEmail,authStep,otp,setOtp,sendOtp,verifyOtp,authBusy,error,notice,setAuthStep,setError,setNotice}=props;
 const switchMode=mode=>{setCustomerMode(mode);setOtp('');setAuthStep('email');setError('');setNotice('');setCustomerRegistration({name:'',phone:''});};
 return <div className="account-panel customer-portal">
  <div className="panel-title"><div><span className="panel-kicker">CUSTOMER ACCOUNT</span><h3>{customerToken?'Aapki bookings':customerMode==='register'?'Naya customer account':'Customer login'}</h3><p>{customerToken?'Aapki bookings aur fare updates yahan milenge.':'Email enter karein. Login code aapke email par aayega.'}</p></div><span className="panel-icon">↗</span></div>
  {customerToken?<><div className="customer-account-bar"><div><small>LOGGED IN AS</small><strong>{customerUser?.name||'RideYou Customer'}</strong><span>{customerUser?.email||customerUser?.phone||'Customer account'}</span></div><button className="mini" type="button" onClick={logoutCustomer}>Logout</button></div>
   {reference&&<div className="notice success">New booking request: <strong>{reference}</strong></div>}
   <div className="customer-booking-heading"><div><b>Booking history</b><small>{customerBookings.length} saved {customerBookings.length===1?'journey':'journeys'}</small></div><button className="mini" type="button" onClick={()=>loadCustomerBookings()} disabled={customerBusy}>{customerBusy?'Loading…':'Refresh'}</button></div>
   {customerError&&<div className="notice error">{customerError}</div>}
   {customerBookings.length?customerBookings.map(item=><article className="ride-card customer-ride" key={item.reference}><div className="ride-card-head"><span className="panel-kicker">{item.reference}</span><span className="ride-status">{item.status}</span></div><strong>{item.pickup} <span>→</span> {item.destination}</strong><div className="customer-ride-meta"><span>{formatDate(item.ride_at)}</span><span>{item.passengers} passenger(s)</span><span>{item.trip_type}</span></div>{item.quoted_fare!=null&&<><b className="customer-fare">{money(item.quoted_fare)}</b>{item.status==='quoted'&&<button className="mini primary" type="button" onClick={()=>acceptCustomerQuote(item.reference)}>Accept fare & confirm</button>}</>}{item.vehicles&&<small>Vehicle: {item.vehicles.vehicle_name} · {item.vehicles.registration_number}</small>}{item.drivers&&<small>Driver: {item.drivers.full_name}</small>}</article>):<div className="empty customer-empty">{customerBusy?'Aapki bookings load ho rahi hain.':'Abhi koi booking nahi hai. Pehli ride book karte hi yahan dikh jayegi.'}</div>}
  </>:<>
   <div className="auth-mode-switch" role="tablist" aria-label="Customer account action">
    <button type="button" className={customerMode==='register'?'active':''} onClick={()=>switchMode('register')}>Naya account</button>
    <button type="button" className={customerMode==='login'?'active':''} onClick={()=>switchMode('login')}>Email se login</button>
   </div>
   <form className="owner-form customer-login-form" onSubmit={authStep==='email'?sendOtp:verifyOtp}>
    {customerMode==='register'&&<>
     <label>Aapka naam<input value={customerRegistration.name} onChange={e=>setCustomerRegistration(v=>({...v,name:e.target.value}))} required minLength="2" maxLength="80" autoComplete="name" placeholder="Poora naam"/></label>
     <label>Mobile number<input value={customerRegistration.phone} onChange={e=>setCustomerRegistration(v=>({...v,phone:e.target.value.replace(/\D/g,'').slice(0,10)}))} required pattern="[6-9][0-9]{9}" inputMode="numeric" autoComplete="tel" placeholder="10 digit mobile number"/></label>
    </>}
    <label>Email address<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required maxLength="254" autoComplete="email" placeholder="name@example.com"/></label>
    {authStep==='otp'&&<label>Email par aaya code<input value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,8))} required inputMode="numeric" autoComplete="one-time-code" placeholder="OTP enter karein"/></label>}
    {error&&<div className="notice error" role="alert">{error}</div>}{customerError&&<div className="notice error" role="alert">{customerError}</div>}{notice&&<div className="notice success" role="status">{notice}</div>}
    <button className="submit" disabled={authBusy}>{authBusy?'Please wait…':authStep==='email'?'Email par OTP bhejein':'OTP verify karke login karein'} <span>↗</span></button>
    <p className="account-helper">{customerMode==='register'?'Account banane ke liye naam, mobile aur email ek baar dein. Password yaad rakhne ki zaroorat nahi.':'Apna registered email daalein. Password ki zaroorat nahi.'}</p>
   </form>
  </>}
 </div>;
}
