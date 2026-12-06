import { useState } from 'react';
import AdminDashboard from './AdminDashboard.jsx';

export default function AdminPortal(props){
 const {
  adminToken,adminUser,adminLogin,logoutAdmin,adminLoginBusy,adminLoginError,
  adminData,adminLoading,adminError,adminBusy,refreshAdmin,quoteBooking,deleteAdminBooking,verifyAdminCompletion,
  assignBooking,updateTripStatus,approveVehicle,addDriver,addAdminVehicle,claimDriver,updateAdminVehicle,deleteAdminVehicle,updateAdminDriver,deleteAdminDriver,resetCustomerKey,resetDriverKey,
 }=props;
 const [selectedAdmin,setSelectedAdmin]=useState('md_kaif');
 const [password,setPassword]=useState('');
 const authorised=Boolean(adminToken&&adminData);
 async function submit(e){
  e.preventDefault();
  const ok=await adminLogin(selectedAdmin,password);
  if(ok)setPassword('');
 }
 return <div className="account-panel admin-portal">
  <div className="panel-title"><div><span className="panel-kicker">ADMIN LOGIN</span><h3>{authorised?'RideYou operations':'Admin sign in'}</h3><p>{authorised?'Bookings, vehicles aur drivers manage karein.':'Apna Admin account select karke secure password enter karein.'}</p></div><span className="panel-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg></span></div>
  <div className="admin-name-list"><b>RideYou Admins</b><span>MD Kaif</span><span>Sujeet Kumar</span></div>
  {authorised?<><div className="admin-session"><span>Logged in: {adminUser?.display_name||'RideYou Admin'}</span><button className="mini" type="button" onClick={logoutAdmin}>Logout</button></div><AdminDashboard data={adminData} loading={adminLoading} error={adminError} onRefresh={refreshAdmin} onQuote={quoteBooking} onAssign={assignBooking} onStatus={updateTripStatus} onDeleteBooking={deleteAdminBooking} onVerifyCompletion={verifyAdminCompletion} onVehicle={approveVehicle} onDriver={addDriver} onAddVehicle={addAdminVehicle} onClaimDriver={claimDriver} onUpdateVehicle={updateAdminVehicle} onDeleteVehicle={deleteAdminVehicle} onUpdateDriver={updateAdminDriver} onDeleteDriver={deleteAdminDriver} onResetCustomerKey={resetCustomerKey} onResetDriverKey={resetDriverKey} busy={adminBusy}/></>
   :<div className="admin-access-flow">
    <form className="owner-form" onSubmit={submit}>
     <label>Admin account
      <select value={selectedAdmin} onChange={e=>setSelectedAdmin(e.target.value)}>
       <option value="md_kaif">MD Kaif</option>
       <option value="sujeet_kumar">Sujeet Kumar</option>
      </select>
     </label>
     <label>Admin password
      <input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength="12" maxLength="200" autoComplete="current-password" placeholder="Apna secure password enter karein"/>
     </label>
     {adminLoginError&&<div className="notice error" role="alert">{adminLoginError}</div>}
     {adminError&&<div className="notice error" role="alert">{adminError}</div>}
     <button className="submit" disabled={adminLoginBusy||!password}>{adminLoginBusy?'Please wait…':'Secure Admin Login'} <span>↗</span></button>
     <p className="account-helper">Password sirf server par verify hota hai. Login session 12 ghante mein expire ho jayega. Email OTP ki zaroorat nahi hai.</p>
    </form>
   </div>}
 </div>;
}
