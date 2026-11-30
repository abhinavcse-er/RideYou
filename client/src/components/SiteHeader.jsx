export default function SiteHeader({health}){
 return <header className="top wrap" id="home">
  <a className="logo" href="#home" aria-label="RideYou home"><span className="mark">R</span><span>Ride<span className="orange">You</span><small>BIHAR · INDIA</small></span></a>
  <div className="top-actions">
   <span className={'service-state '+(health==='online'?'online':'')}>{health==='online'?'● सेवा चालू है':health==='offline'?'सेवा बंद है':'जाँच हो रही है'}</span>
   <a className="top-link" href="#booking">गाड़ी बुक करें</a>
  </div>
 </header>;
}
