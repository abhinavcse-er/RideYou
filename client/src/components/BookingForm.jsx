export default function BookingForm({booking,setBooking,chosen,submitBooking,error,notice,reference,selected,submitting,customerToken,customerUser}){
 const update=(key,value)=>setBooking(current=>({...current,[key]:value}));
 return <form className="form booking-form-v2" onSubmit={submitBooking}>
  <div className="form-title"><div><small>RIDEYOU BOOKING</small><h3>अपनी यात्रा की जानकारी दें</h3></div><span>बुकिंग 01</span></div>
  {customerToken?<div className="booking-account-chip"><span>✓</span><div><b>{customerUser?.name||'Customer account active'}</b><small>{customerUser?.phone||customerUser?.email||'RideYou में लॉगिन है'}</small></div><a href="#workspace">खाता</a></div>:<div className="booking-auth-gate"><div><b>पहले ग्राहक खाता खोलें</b><p>बुकिंग भेजने के लिए रजिस्टर या लॉगिन करना जरूरी है।</p></div><a href="#workspace">लॉगिन करें <span>↗</span></a></div>}
  <label>चुनी हुई गाड़ी
   <div className="booking-selected-car"><input value={chosen?chosen.vehicle_name+' · '+(chosen.registration_number||''):'अभी गाड़ी नहीं चुनी गई'} readOnly aria-label="Selected vehicle"/><a href="#vehicles">गाड़ी बदलें</a></div>
  </label>
  <div className="booking-route-grid">
   <label><span className="field-step">01</span> कहाँ से उठाना है?
    <input value={booking.pickup} onChange={e=>update('pickup',e.target.value)} maxLength="180" required autoComplete="street-address" placeholder="गाँव, मोहल्ला या पूरा पता"/>
   </label>
   <label><span className="field-step">02</span> कहाँ जाना है?
    <input value={booking.destination} onChange={e=>update('destination',e.target.value)} maxLength="180" required placeholder="शहर या पूरा पता"/>
   </label>
  </div>
  <div className="two">
   <label>यात्रा की तारीख<input type="date" value={booking.rideDate} min={new Date().toLocaleDateString('en-CA')} onChange={e=>update('rideDate',e.target.value)} required/></label>
   <label>पिकअप का समय<input type="time" value={booking.rideTime} onChange={e=>update('rideTime',e.target.value)} required/></label>
  </div>
  <div className="two">
   <label>यात्रा का प्रकार<select value={booking.tripType} onChange={e=>update('tripType',e.target.value)}><option value="local">लोकल / शहर के अंदर</option><option value="outstation">दूसरे शहर / आउटस्टेशन</option></select></label>
   <label>कुल यात्री<select value={booking.passengers} onChange={e=>update('passengers',Number(e.target.value))}>{[1,2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n} यात्री</option>)}</select></label>
  </div>
  <label>अतिरिक्त जानकारी <span className="optional-label">(जरूरी नहीं)</span><textarea value={booking.note} onChange={e=>update('note',e.target.value)} maxLength="500" rows="3" placeholder="सामान, बच्चों की सीट या कोई खास जरूरत…"/></label>
  {error&&<div className="notice error" role="alert">{error}</div>}{notice&&<div className="notice success" role="status">{notice}</div>}
  {reference&&<div className="reference-card"><small>आपकी बुकिंग आईडी</small><strong>{reference}</strong><span>इस आईडी को संभालकर रखें।</span></div>}
  <button className="submit booking-submit" disabled={!selected||submitting||!customerToken}>{submitting?'बुकिंग भेजी जा रही है…':'बुकिंग रिक्वेस्ट भेजें'} <span>→</span></button>
  <small className="privacy">अभी ऑनलाइन भुगतान नहीं। RideYou Admin उपलब्धता देखकर किराया और गाड़ी की पुष्टि करेगा।</small>
 </form>;
}
