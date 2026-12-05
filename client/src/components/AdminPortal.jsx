import { useState } from 'react';
import AdminDashboard from './AdminDashboard.jsx';

const adminKeys={'101':'MD Kaif','102':'Sujeet Kumar'};

export default function AdminPortal(props){
 const {session,authClient,authStep,sendOtp,verifyOtp,authEmail,setAuthEmail,otp,setOtp,error,notice,authBusy,adminData,adminLoading,adminError,adminBusy,refreshAdmin,quoteBooking,assignBooking,updateTripStatus,verifyOwner,approveVehicle,addDriver,claimDriver,submitSupportRequest}=props;
 const [accessKey,setAccessKey]=useState('');
 const [selectedAdmin,setSelectedAdmin]=useState('');
 const [keyError,setKeyError]=useState('');
 const authorised=Boolean(session&&adminData);
 const unlock=(e)=>{
  e.preventDefault();
  const name=adminKeys[accessKey.trim()];
  if(!name){setSelectedAdmin('');setKeyError('Invalid admin key. 101 ya 102 enter karein.');return;}
  setSelectedAdmin(name);setKeyError('');
 };
 return <div className="account-panel admin-portal">
  <div className="panel-title"><div><span className="panel-kicker">ADMIN LOGIN</span><h3>{authorised?'RideYou operations':'Admin sign in'}</h3><p>{authorised?'Bookings, owners, vehicles aur drivers manage karein.':'Admin key enter karke apna authorised admin profile choose karein.'}</p></div><span className="panel-icon">⌘</span></div>
  <div className="admin-name-list"><b>RideYou Admins</b><span>MD Kaif</span><span>Sujeet Kumar</span></div>
  {authorised?<><div className="admin-session"><span>Logged in: {session.user?.email||session.user?.id}</span><button className="mini" type="button" onClick={()=>authClient.auth.signOut()}>Logout</button></div><AdminDashboard data={adminData} loading={adminLoading} error={adminError} onRefresh={refreshAdmin} onQuote={quoteBooking} onAssign={assignBooking} onStatus={updateTripStatus} onOwner={verifyOwner} onVehicle={approveVehicle} onDriver={addDriver} onClaimDriver={claimDriver} busy={adminBusy}/></>
   :session?<div className="owner-pending-note"><b>Is email ko Admin access nahi mila hai.</b><p>Admin login sirf authorised accounts ke liye hai.</p><button className="mini" type="button" onClick={()=>authClient.auth.signOut()}>Logout</button>{adminError&&<div className="notice error">{adminError}</div>}</div>
   :<div className="admin-access-flow">
     {!selectedAdmin?<form className="owner-form" onSubmit={unlock}>
       <label>Admin access key<input value={accessKey} onChange={e=>setAccessKey(e.target.value.replace(/\D/g,'').slice(0,3))} inputMode="numeric" pattern="10[12]" maxLength="3" required placeholder="101 ya 102"/></label>
       {keyError&&<div className="notice error" role="alert">{keyError}</div>}
       <button className="submit">Admin panel kholein <span>↗</span></button>
       <p className="account-helper">101 — MD Kaif · 102 — Sujeet Kumar</p>
     </form>:<><div className="admin-selected"><span>Selected Admin</span><b>{selectedAdmin}</b><button className="mini" type="button" onClick={()=>{setSelectedAdmin('');setAccessKey('');}}>Change</button></div>
      <form className="owner-form" onSubmit={authStep==='email'?sendOtp:verifyOtp}>
       <label>Admin email<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required maxLength="254" autoComplete="email" placeholder="Authorised admin email"/></label>
       {authStep==='otp'&&<label>Email par aaya code<input value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,8))} required inputMode="numeric" autoComplete="one-time-code" placeholder="OTP enter karein"/></label>}
       {error&&<div className="notice error" role="alert">{error}</div>}{notice&&<div className="notice success" role="status">{notice}</div>}{adminError&&<div className="notice error">{adminError}</div>}
       <button className="submit" disabled={authBusy}>{authBusy?'Please wait…':authStep==='email'?'Email par OTP bhejein':'OTP verify karke login karein'} <span>↗</span></button>
       <p className="account-helper">Admin key profile select karti hai. Actual dashboard access ke liye authorised email OTP aur server-side Admin permission zaroori hai.</p>
      </form></>}
    </div>}
 </div>;
}
