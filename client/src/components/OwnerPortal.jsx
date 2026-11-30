export default function OwnerPortal(props){
 const {session,authClient,authStep,sendOtp,verifyOtp,authEmail,setAuthEmail,otp,setOtp,error,notice,authBusy,ownerData,ownerVehicles,vehicleForm,setVehicleForm,vehiclePhoto,setVehiclePhoto,addVehicle,ownerMode,setOwnerMode,ownerRegistration,setOwnerRegistration}=props;
 const registered=Boolean(session&&ownerData);
 const switchMode=(mode)=>{setOwnerMode(mode);setOtp('');props.setAuthStep('email');props.setError('');props.setNotice('');};
 return <div className="account-panel owner-portal">
 {registered?<div className="owner-dashboard-view">
  <div className="owner-profile-heading"><div className="owner-avatar">👤</div><div className="owner-profile-copy"><h3>गाड़ी मालिक का पेज</h3><p><b>मालिक का नाम:</b> {ownerData.business_name||'आपका नाम'}</p><p><b>ईमेल:</b> {session.user?.email||authEmail}</p><span className={'owner-status-pill '+(ownerData.verification_status==='verified'?'is-verified':'')}>{ownerData.verification_status==='verified'?'✓ सत्यापित':'◷ स्थिति: Admin की जाँच बाकी'}</span></div></div>
  {notice&&<div className="notice success">{notice}</div>}{error&&<div className="notice error">{error}</div>}
  {ownerData.verification_status!=='verified'&&<div className="owner-pending-note"><b>आपकी जानकारी की जाँच चल रही है</b><p>Admin की मंजूरी मिलने के बाद आप अपनी गाड़ी जोड़ सकेंगे।</p></div>}
  {ownerData.verification_status==='verified'&&<form className="owner-form vehicle-owner-form owner-yellow-form" onSubmit={addVehicle}>
   <h4>🚘 अपनी गाड़ी जोड़ें</h4><div className="owner-fields-grid">
    <label>गाड़ी का नाम<input value={vehicleForm.vehicleName} onChange={e=>setVehicleForm(v=>({...v,vehicleName:e.target.value}))} required placeholder="जैसे - Innova, Alto"/></label>
    <label>गाड़ी का प्रकार<select value={vehicleForm.vehicleClass} onChange={e=>setVehicleForm(v=>({...v,vehicleClass:e.target.value}))}>{[['hatchback','Hatchback'],['sedan','Sedan'],['suv','SUV'],['muv','MUV'],['van','Van'],['luxury','Luxury car']].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <label>गाड़ी नंबर<input value={vehicleForm.registrationNumber} onChange={e=>setVehicleForm(v=>({...v,registrationNumber:e.target.value.toUpperCase()}))} required placeholder="जैसे - BR01AB1234"/></label>
    <label>कितनी सीटें<select value={vehicleForm.seats} onChange={e=>setVehicleForm(v=>({...v,seats:e.target.value}))}>{[4,5,6,7,8,9,10,11,12].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
    <label>शुरुआती किराया (₹)<input type="number" min="0" value={vehicleForm.baseFare} onChange={e=>setVehicleForm(v=>({...v,baseFare:e.target.value}))} placeholder="जैसे - 1200 प्रति दिन"/></label>
    <label className="owner-photo-field">गाड़ी की फोटो<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setVehiclePhoto(e.target.files?.[0]||null)}/><small className="photo-upload-help">{vehiclePhoto?vehiclePhoto.name+' — फोटो छोटी करके अपलोड होगी।':'फोटो चुनें (JPG, PNG या WebP)'}</small></label>
   </div><button className="submit owner-yellow-submit" disabled={authBusy}>🚘 गाड़ी जमा करें</button>
  </form>}
  <section className="owner-fleet-list"><div className="owner-fleet-heading"><h4>☷ मेरी गाड़ियाँ</h4><span>{ownerVehicles.length} गाड़ियाँ</span></div>{ownerVehicles.length?<div className="owner-fleet-table"><div className="owner-fleet-row owner-fleet-header"><b>फोटो</b><b>गाड़ी का नाम</b><b>स्थिति</b></div>{ownerVehicles.map(v=><article className="owner-fleet-row" key={v.id}><div>{v.photo_url?<img src={v.photo_url} alt={v.vehicle_name} loading="lazy"/>:<span className="owner-no-photo">🚘</span>}</div><strong>{v.vehicle_name}</strong><span className={'owner-fleet-status '+(v.status==='active'?'active':'')}>{v.status==='active'?'✓ सक्रिय':v.status||'जाँच बाकी'}</span></article>)}</div>:<div className="empty">अभी कोई गाड़ी नहीं जोड़ी गई है।</div>}</section>
  <button className="mini owner-logout" type="button" onClick={()=>authClient.auth.signOut()}>लॉगआउट</button>
 </div>:session?<div className="owner-pending-note"><b>This session is not connected to a Vehicle Owner profile.</b><p>Sign out and choose Register or Sign in with the correct owner email.</p><button className="mini" type="button" onClick={()=>authClient.auth.signOut()}>Sign out</button></div>:<>
  <div className="panel-title"><div><span className="panel-title-kicker">VEHICLE PARTNER</span><h3>{ownerMode==='register'?'गाड़ी मालिक का खाता बनाएँ':'गाड़ी मालिक लॉगइन'}</h3><p>ईमेल से आगे बढ़ें। आपके ईमेल पर एक कोड भेजा जाएगा।</p></div><span className="panel-icon">🚘</span></div>
  <div className="auth-mode-switch" role="tablist" aria-label="Owner account action"><button type="button" className={ownerMode==='register'?'active':''} onClick={()=>switchMode('register')}>नया खाता</button><button type="button" className={ownerMode==='login'?'active':''} onClick={()=>switchMode('login')}>लॉगइन</button></div>
  <form className="owner-form" onSubmit={authStep==='email'?sendOtp:verifyOtp}>
   {ownerMode==='register'&&<><div className="two"><label>पूरा नाम<input value={ownerRegistration.fullName} onChange={e=>setOwnerRegistration(v=>({...v,fullName:e.target.value}))} minLength="2" maxLength="100" required placeholder="आपका नाम"/></label><label>मालिक / व्यवसाय का नाम<input value={ownerRegistration.businessName} onChange={e=>setOwnerRegistration(v=>({...v,businessName:e.target.value}))} minLength="2" maxLength="100" required placeholder="नाम"/></label></div><label>मोबाइल नंबर<input value={ownerRegistration.phone} onChange={e=>setOwnerRegistration(v=>({...v,phone:e.target.value.replace(/\D/g,'').slice(0,10)}))} required pattern="[6-9][0-9]{9}" inputMode="numeric" placeholder="10 अंकों का मोबाइल नंबर"/></label></>}
   <label>ईमेल पता<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required maxLength="254" autoComplete="email" placeholder="name@example.com"/></label>
   {authStep==='otp'&&<label>ईमेल पर आया कोड<input value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,8))} required inputMode="numeric" autoComplete="one-time-code" placeholder="कोड लिखें"/></label>}
   {error&&<div className="notice error" role="alert">{error}</div>}{notice&&<div className="notice success" role="status">{notice}</div>}
   <button className="submit" disabled={authBusy}>{authBusy?'कृपया रुकें…':authStep==='email'?(ownerMode==='register'?'ईमेल कोड भेजें':'लॉगइन कोड भेजें'):'कोड जाँचें और आगे बढ़ें'} <span>↗</span></button><p className="account-helper">मालिक का खाता Admin की मंजूरी के बाद सक्रिय होगा।</p>
  </form>
 </>}
 </div>;
}