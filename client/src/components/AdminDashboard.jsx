import { useMemo, useState } from 'react';
import { money, formatDate, toIndiaDateInput, indiaDateTimeToIso } from '../utils/format.js';
import { AdminBookingRouteMap } from './BiharRoutePicker.jsx';

const tabs=[['bookings','Bookings'],['customers','Customers'],['vehicles','Vehicles'],['drivers','Drivers']];
export default function AdminDashboard({data,loading,error,onRefresh,onQuote,onAssign,onStatus,onDeleteBooking,onVerifyCompletion,onVehicle,onDriver,onClaimDriver,onUpdateVehicle,onDeleteVehicle,onUpdateDriver,onDeleteDriver,onAddVehicle,onResetCustomerKey,onResetDriverKey,busy}){
 const [tab,setTab]=useState('bookings'),[fares,setFares]=useState({}),[assignments,setAssignments]=useState({}),[driver,setDriver]=useState({fullName:'',phone:''}),[issuedKey,setIssuedKey]=useState(null),[vehicleDraft,setVehicleDraft]=useState({vehicleName:'',vehicleClass:'sedan',registrationNumber:'',seats:4,baseFare:''}),[vehiclePhoto,setVehiclePhoto]=useState(null),[routeOpen,setRouteOpen]=useState({}),[adminCodes,setAdminCodes]=useState({});
 const filtered=useMemo(()=>data?.bookings||[],[data]);
 if(loading&&!data)return <div className="admin-empty">Admin dashboard load ho raha hai…</div>;
 if(error&&!data)return <div className="notice error">{error}<button className="mini" onClick={onRefresh}>Retry</button></div>;
 const stats=data?.stats||{};
 const updateAssignment=(booking,field,value)=>setAssignments(current=>{
  const existing=current[booking.id]||{};
  return {...current,[booking.id]:{
   vehicleId:existing.vehicleId||'',
   driverId:existing.driverId||'',
   endDate:existing.endDate??toIndiaDateInput(booking.ride_at),
   endTime:existing.endTime||'',
   ...existing,
   [field]:value,
  }};
 });
 const getAssignmentEndAt=booking=>{
  const assignment=assignments[booking.id]||{};
  return indiaDateTimeToIso(assignment.endDate??toIndiaDateInput(booking.ride_at),assignment.endTime||'');
 };
 return <div className="admin-shell">
  <div className="admin-head"><div><span className="eyebrow">RIDEYOU CONTROL ROOM</span><h3>Operations <em>overview</em></h3><p>Bookings, customers, drivers aur four-wheeler fleet ek jagah manage karein.</p></div><button className="mini primary" onClick={onRefresh} disabled={busy}>↻ Refresh</button></div>
  <div className="admin-stats">{[['Total bookings',stats.totalBookings],['New requests',stats.newRequests],['Fare approval',stats.awaitingAcceptance],['Active trips',stats.activeTrips],['Pending vehicles',stats.pendingVehicles]].map(([label,value])=><article key={label}><small>{label}</small><strong>{value??0}</strong></article>)}</div>
  <div className="admin-tabs">{tabs.map(([id,label])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}</div>
  {issuedKey&&<div className="notice success" role="status"><b>{issuedKey.label}</b><strong className="access-key-value">{issuedKey.key}</strong><small>Yeh Key sirf abhi dikh rahi hai. Isse user ko de dein; dobara dekhne ke liye reset karna padega.</small><button type="button" className="mini" onClick={()=>setIssuedKey(null)}>Hide Key</button></div>}
  {tab==='bookings'&&<div className="admin-list">{filtered.map(b=><article className="admin-card" key={b.id}>
   <div className="admin-card-top"><div><small>{b.reference}</small><h4>{b.customer_name}</h4></div><span className={'status-pill '+b.status}>{b.status}</span><button type="button" className="mini" disabled={busy} onClick={()=>{const active=['assigned','started'].includes(b.status);const warning=active?'\n\nYeh trip driver ko assign/started hai. Delete karne par driver dashboard se bhi booking hat jayegi. Kya aap sure hain?':' Kya aap is booking ko permanently delete karna chahte hain?';if(window.confirm('Booking delete karein?'+warning))onDeleteBooking(b.id);}}>Delete booking</button></div>
   {(b.status==='assigned'||b.status==='started'||b.driver_id)&&<div className="admin-meta admin-assigned-driver"><span><b>Assigned driver:</b> {(data.drivers||[]).find(d=>d.id===b.driver_id)?.full_name||'Driver details unavailable'}</span><span><b>Vehicle:</b> {(data.vehicles||[]).find(v=>v.id===b.vehicle_id)?.vehicle_name||'Vehicle details unavailable'}</span></div>}
   <p className="admin-route">{b.pickup} <b>→</b> {b.destination}</p><button type="button" className="mini admin-route-toggle" onClick={()=>setRouteOpen(v=>({...v,[b.id]:!v[b.id]}))}>{routeOpen[b.id]?'Map band karein':'Map / route dekhein'}</button>{routeOpen[b.id]&&<AdminBookingRouteMap booking={b}/>}<div className="admin-meta"><span>{formatDate(b.ride_at)}</span><span>{b.passengers} passengers</span><span>{b.trip_type}</span><span>{b.customer_phone}</span></div>
   {b.quoted_fare!=null&&<p className="admin-fare">Quoted: <strong>{money(b.quoted_fare)}</strong></p>}
   {b.status==='requested'&&<div className="admin-actions"><input aria-label="Fare in rupees" type="number" min="0" placeholder="Fare ₹" value={fares[b.id]||''} onChange={e=>setFares(v=>({...v,[b.id]:e.target.value}))}/><button className="mini primary" disabled={busy||!fares[b.id]} onClick={()=>onQuote(b.id,fares[b.id])}>Send fare quote</button></div>}
   {b.status==='accepted'&&<><div className="admin-actions admin-assign"><select aria-label="Select four-wheeler" value={assignments[b.id]?.vehicleId||''} onChange={e=>updateAssignment(b,'vehicleId',e.target.value)}><option value="">Select four-wheeler</option>{(data.vehicles||[]).filter(v=>v.status==='active'&&v.vehicle_class).map(v=><option key={v.id} value={v.id}>{v.vehicle_name} · {v.registration_number}</option>)}</select><select aria-label="Select driver" value={assignments[b.id]?.driverId||''} onChange={e=>updateAssignment(b,'driverId',e.target.value)}><option value="">Select driver</option>{(data.drivers||[]).filter(d=>d.active&&d.verification_status==='verified'&&d.admin_id===data.admin?.id).map(d=><option key={d.id} value={d.id}>{d.full_name}</option>)}</select><input aria-label="Expected trip end date" type="date" min={toIndiaDateInput(b.ride_at)} value={assignments[b.id]?.endDate??toIndiaDateInput(b.ride_at)} onChange={e=>updateAssignment(b,'endDate',e.target.value)}/><input aria-label="Expected trip end time" type="time" value={assignments[b.id]?.endTime||''} onChange={e=>updateAssignment(b,'endTime',e.target.value)}/><button className="mini primary" disabled={busy||!assignments[b.id]?.vehicleId||!assignments[b.id]?.driverId||!getAssignmentEndAt(b)||new Date(getAssignmentEndAt(b)).getTime()<=new Date(b.ride_at).getTime()} onClick={()=>onAssign(b.id,{...assignments[b.id],endAt:getAssignmentEndAt(b)})}>Assign trip</button></div><small className="account-helper">End date booking ki pickup date se auto-fill hai. Trip late tak chale to date badlein; end time bharna zaroori hai. Pickup: {formatDate(b.ride_at)}</small></>}
   {b.status==='assigned'&&<small className="account-helper">Driver pickup OTP verify karne ke baad hi trip start hogi.</small>}
   {b.status==='started'&&b.adminOtpPending&&<div className="admin-otp-verify">
    <div><b>Final trip verification</b><small>Driver se mila 4-digit Admin OTP enter karein.</small></div>
    <input aria-label="Admin completion OTP" inputMode="numeric" autoComplete="one-time-code" maxLength="4" placeholder="4-digit OTP" value={adminCodes[b.id]||''} onChange={e=>setAdminCodes(v=>({...v,[b.id]:e.target.value.replace(/\D/g,'').slice(0,4)}))}/>
    <button type="button" className="mini primary" disabled={busy||(adminCodes[b.id]||'').length!==4} onClick={async()=>{const ok=await onVerifyCompletion(b.id,adminCodes[b.id]);if(ok)setAdminCodes(v=>({...v,[b.id]:''}));}}>Verify & complete</button>
   </div>}
   {b.status==='started'&&!b.adminOtpPending&&<small className="account-helper">Trip active hai. Driver Customer completion OTP verify karega; uske baad Admin OTP yahan enter karein.</small>}
  </article>)}</div>}
  {tab==='customers'&&<div className="admin-list">{(data.customers||[]).map(c=><article className="admin-card" key={c.id}>
   <div className="admin-card-top"><div><h4>{c.full_name}</h4><small>{c.phone} · Joined {formatDate(c.created_at)}</small></div><span className="status-pill">Customer</span></div>
   <button type="button" className="mini primary" disabled={busy} onClick={async()=>{const result=await onResetCustomerKey(c.id);if(result?.accessKey)setIssuedKey({label:c.full_name+' ki nayi RideYou Key',key:result.accessKey});}}>Reset Customer Key</button>
  </article>)}</div>}
  {tab==='vehicles'&&<><form className="admin-driver-form" onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;const saved=await onAddVehicle({...vehicleDraft,photo:vehiclePhoto});if(saved){setVehicleDraft({vehicleName:'',vehicleClass:'sedan',registrationNumber:'',seats:4,baseFare:''});setVehiclePhoto(null);form.reset();}}}>
   <h4>गाड़ी जोड़ें · Admin managed</h4>
   <input required minLength="2" maxLength="100" placeholder="गाड़ी का नाम (जैसे Ertiga)" value={vehicleDraft.vehicleName} onChange={e=>setVehicleDraft(v=>({...v,vehicleName:e.target.value}))}/>
   <select required value={vehicleDraft.vehicleClass} onChange={e=>setVehicleDraft(v=>({...v,vehicleClass:e.target.value}))}>{['hatchback','sedan','suv','muv','van','luxury'].map(c=><option key={c} value={c}>{c.toUpperCase()}</option>)}</select>
   <input required minLength="5" maxLength="20" placeholder="गाड़ी नंबर" value={vehicleDraft.registrationNumber} onChange={e=>setVehicleDraft(v=>({...v,registrationNumber:e.target.value.toUpperCase()}))}/>
   <select required value={vehicleDraft.seats} onChange={e=>setVehicleDraft(v=>({...v,seats:Number(e.target.value)}))}>{[4,5,6,7,8,9,10,11,12].map(n=><option key={n} value={n}>{n} सीट</option>)}</select>
   <input type="number" min="0" max="1000000" placeholder="शुरुआती किराया ₹ (वैकल्पिक)" value={vehicleDraft.baseFare} onChange={e=>setVehicleDraft(v=>({...v,baseFare:e.target.value}))}/>
   <label className="admin-vehicle-photo-field">गाड़ी की एक फोटो<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setVehiclePhoto(e.target.files?.[0]||null)}/></label>
   <small className="account-helper">{vehiclePhoto?vehiclePhoto.name+' — WebP में compress होकर upload होगी।':'JPG, PNG या WebP फोटो चुनें (8 MB तक)। फोटो अपने-आप छोटी होगी।'}</small>
   <small className="account-helper">यह गाड़ी इसी Admin के fleet में active होगी।</small>
   <button className="mini primary" disabled={busy}>गाड़ी सेव करें</button>
  </form><div className="admin-list">{(data.vehicles||[]).map(v=><article className="admin-card" key={v.id}><div className="admin-card-top"><div><h4>{v.vehicle_name}</h4><small>{v.registration_number} · {v.seats} seats</small></div><span className="status-pill">{v.status}</span></div>{v.photo_url&&<img className="admin-vehicle-photo-preview" src={v.photo_url} alt={v.vehicle_name+' vehicle'} loading="lazy"/>}<p className="admin-meta">Class: {v.vehicle_class||'Unclassified'} · Admin fleet</p>{v.status==='pending'&&<div className="admin-actions"><select id={'class-'+v.id} defaultValue=""><option value="" disabled>Choose class</option>{['hatchback','sedan','suv','muv','van','luxury'].map(c=><option key={c}>{c}</option>)}</select><button className="mini primary" disabled={busy} onClick={()=>{const el=document.getElementById('class-'+v.id);if(el?.value)onVehicle(v.id,'active',el.value);}}>Approve four-wheeler</button><button className="mini" disabled={busy} onClick={()=>onVehicle(v.id,'rejected')}>Reject</button></div>}<div className="admin-actions"><button type="button" className="mini" disabled={busy} onClick={()=>{const vehicleName=window.prompt('गाड़ी का नाम',v.vehicle_name);if(vehicleName===null)return;const registrationNumber=window.prompt('गाड़ी नंबर',v.registration_number);if(registrationNumber===null)return;const seats=window.prompt('सीटें',String(v.seats));if(seats===null)return;const baseFare=window.prompt('शुरुआती किराया (₹)',String(v.base_fare??''));if(baseFare===null)return;const vehicleClass=window.prompt('Class: hatchback / sedan / suv / muv / van / luxury',v.vehicle_class||'sedan');if(vehicleClass===null)return;onUpdateVehicle(v.id,{vehicleName,registrationNumber,seats:Number(seats),baseFare:baseFare===''?null:Number(baseFare),vehicleClass,driverId:v.driver_id||null});}}>Edit details</button><button type="button" className="mini" disabled={busy} onClick={()=>onDeleteVehicle(v.id)}>Delete</button></div></article>)}</div></>}
  {tab==='drivers'&&<><form className="admin-driver-form" onSubmit={async e=>{e.preventDefault();const result=await onDriver(driver);if(result?.ok){setDriver({fullName:'',phone:''});setIssuedKey({label:'Naye Driver ki RideYou Key',key:result.accessKey});}}}>
   <h4>Driver account बनाएँ · Admin approval</h4>
   <input required minLength="2" maxLength="100" placeholder="Driver का पूरा नाम" value={driver.fullName} onChange={e=>setDriver(v=>({...v,fullName:e.target.value}))}/>
   <input required pattern="[6-9][0-9]{9}" maxLength="10" inputMode="numeric" placeholder="10-digit mobile" value={driver.phone} onChange={e=>setDriver(v=>({...v,phone:e.target.value.replace(/\D/g,'').slice(0,10)}))}/>
   <small className="account-helper">Account bante hi Driver ke liye unique RideYou Key generate hogi. Driver ko Key de dein.</small>
   <button className="mini primary" disabled={busy}>Create Driver & Generate Key</button>
  </form>
  <div className="admin-list">{(data.drivers||[]).map(d=><article className="admin-card" key={d.id}><h4>{d.full_name}</h4><p className="admin-meta">{d.phone} · {d.verification_status} · {d.active?'Active':'Inactive'} · {d.assigned_admin?.display_name||'Admin not assigned'}</p>{!d.admin_id&&<button className="mini primary" disabled={busy} onClick={()=>onClaimDriver(d.id)}>Assign to me</button>}<div className="admin-actions"><button type="button" className="mini primary" disabled={busy} onClick={async()=>{const result=await onResetDriverKey(d.id);if(result?.accessKey)setIssuedKey({label:d.full_name+' ki nayi RideYou Key',key:result.accessKey});}}>Reset Driver Key</button><button type="button" className="mini" disabled={busy} onClick={()=>{const fullName=window.prompt('Driver name',d.full_name);if(fullName===null)return;const phone=window.prompt('10-digit phone',d.phone);if(phone===null)return;const active=window.confirm('Driver ko Active rakhna hai? OK = Active, Cancel = Inactive');onUpdateDriver(d.id,{fullName,phone,active});}}>Edit driver</button><button type="button" className="mini" disabled={busy} onClick={()=>onDeleteDriver(d.id)}>Delete driver</button></div></article>)}</div></>}

  {error&&<div className="notice error" role="alert">{error}</div>}
 </div>;
}
