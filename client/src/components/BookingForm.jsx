export default function BookingForm({booking,setBooking,chosen,submitBooking,error,notice,reference,selected,submitting,customerToken,customerUser}){
 const update=(field,value)=>setBooking(current=>({...current,[field]:value}));
 return <form className="form ry-booking-form" onSubmit={submitBooking}>
  <div className="form-title"><div><small>BOOK YOUR RIDE</small><h3>यात्रा की जानकारी भरें</h3></div><span>SECURE REQUEST</span></div>
  {customerToken?<div className="booking-account-chip"><span>✓</span><div><b>{customerUser?.name||'Customer account active'}</b><small>{customerUser?.phone||customerUser?.email||'Signed in to RideYou'}</small></div><a href="#workspace">मेरा खाता</a></div>:<div className="booking-auth-gate"><div><b>पहले ग्राहक लॉगिन करें</b><p>बुकिंग भेजने के लिए ग्राहक अकाउंट में लॉगिन या रजिस्टर करें।</p></div><a href="#workspace">अकाउंट खोलें <span>↗</span></a></div>}
  <label>चुनी हुई गाड़ी<input value={chosen?.vehicle_name||'पहले गाड़ी चुनें'} readOnly required aria-label="Selected vehicle"/></label>
  <div className="ry-form-grid">
   <label>कहाँ से जाना है?<input value={booking.pickup} onChange={e=>update('pickup',e.target.value)} maxLength="180" minLength="3" autoComplete="street-address" required placeholder="गाँव, मोहल्ला या पता"/></label>
   <label>कहाँ जाना है?<input value={booking.destination} onChange={e=>update('destination',e.target.value)} maxLength="180" minLength="2" required placeholder="शहर या जगह का नाम"/></label>
  </div>
  <div className="two"><label>यात्रा की तारीख<input type="date" value={booking.rideDate} min={new Date().toLocaleDateString('en-CA')} onChange={e=>update('rideDate',e.target.value)} required/></label><label>पिकअप का समय<input type="time" value={booking.rideTime} onChange={e=>update('rideTime',e.target.value)} required/></label></div>
  <div className="two"><label>यात्रा का प्रकार<select value={booking.tripType} onChange={e=>update('tripType',e.target.value)}><option value="local">शहर / लोकल</option><option value="outstation">दूसरे शहर (Outstation)</option></select></label><label>कितने यात्री?<select value={booking.passengers} onChange={e=>update('passengers',Number(e.target.value))}>{[1,2,3,4,5,6,7,8,9,10,11,12].map(n=><option key={n} value={n}>{n} यात्री</option>)}</select></label></div>
  <label>अतिरिक्त जानकारी <span className="ry-optional">(ज़रूरी नहीं)</span><textarea value={booking.note} onChange={e=>update('note',e.target.value)} maxLength="500" rows="3" placeholder="सामान, रास्ते या किसी खास जरूरत की जानकारी"/></label>
  {error&&<div className="notice error" role="alert">{error}</div>}{notice&&<div className="notice success" role="status">{notice}</div>}
  {reference&&<div className="reference-card"><small>आपकी बुकिंग आईडी</small><strong>{reference}</strong><span>इस नंबर को संभाल कर रखें।</span></div>}
  <button className="submit" disabled={!selected||submitting||!customerToken}>{submitting?'बुकिंग भेजी जा रही है…':'बुकिंग रिक्वेस्ट भेजें'} <span>↗</span></button>
  <small className="privacy">अभी ऑनलाइन पेमेंट नहीं देना है। RideYou Admin उपलब्धता और किराया कन्फर्म करेगा।</small>
 </form>;
}
