import AdminDashboard from './AdminDashboard.jsx';

export default function AdminPortal(props){
 const {session,authClient,authStep,sendOtp,verifyOtp,authEmail,setAuthEmail,otp,setOtp,error,notice,authBusy,adminData,adminLoading,adminError,adminBusy,refreshAdmin,quoteBooking,assignBooking,updateTripStatus,verifyOwner,approveVehicle,addDriver,claimDriver,submitSupportRequest}=props;
 const authorised=Boolean(session&&adminData);
 return <div className="account-panel admin-portal">
  <div className="panel-title"><div><span className="panel-kicker">ADMIN LOGIN</span><h3>{authorised?'RideYou operations':'Admin sign in'}</h3><p>{authorised?'Bookings, owners, vehicles aur drivers manage karein.':'Sirf authorised Admin email se login karein.'}</p></div><span className="panel-icon">⌘</span></div>
  {authorised?<><div className="admin-session"><span>Logged in: {session.user?.email||session.user?.id}</span><button className="mini" type="button" onClick={()=>authClient.auth.signOut()}>Logout</button></div><AdminDashboard data={adminData} loading={adminLoading} error={adminError} onRefresh={refreshAdmin} onQuote={quoteBooking} onAssign={assignBooking} onStatus={updateTripStatus} onOwner={verifyOwner} onVehicle={approveVehicle} onDriver={addDriver} onClaimDriver={claimDriver} busy={adminBusy}/></>
   :session?<div className="owner-pending-note"><b>Is email ko Admin access nahi mila hai.</b><p>Admin login sirf MD Kaif aur Sujjet Kumar ke authorised accounts ke liye hai.</p><button className="mini" type="button" onClick={()=>authClient.auth.signOut()}>Logout</button>{adminError&&<div className="notice error">{adminError}</div>}</div>
   :<form className="owner-form" onSubmit={authStep==='email'?sendOtp:verifyOtp}>
      <label>Admin email<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required maxLength="254" autoComplete="email" placeholder="Apna authorised email likhein"/></label>
      {authStep==='otp'&&<label>Email par aaya code<input value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,8))} required inputMode="numeric" autoComplete="one-time-code" placeholder="OTP enter karein"/></label>}
      {error&&<div className="notice error" role="alert">{error}</div>}{notice&&<div className="notice success" role="status">{notice}</div>}{adminError&&<div className="notice error">{adminError}</div>}
      <button className="submit" disabled={authBusy}>{authBusy?'Please wait…':authStep==='email'?'Email par OTP bhejein':'OTP verify karke login karein'} <span>↗</span></button>
      <p className="account-helper">OTP email verify karta hai. Admin permission server se check hoti hai; public signup se Admin access nahi milta.</p>
    </form>}
 </div>;
}
