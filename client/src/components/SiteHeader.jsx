import Icon from './Icon.jsx';
export default function SiteHeader({health,onChooseRole=()=>{}}){
 return <header className="ry-top" id="home">
  <div className="ry-top-inner wrap">
   <a className="ry-brand" href="#home" aria-label="RideYou home"><span className="ry-brand-mark">R</span><span>Ride<span>You</span><small>BIHAR · INDIA</small></span></a>
   <nav className="ry-nav" aria-label="मुख्य मेन्यू"><a href="#home">होम</a><a href="#booking">गाड़ी बुक करें</a><a href="#workspace">खाता</a><a href="#help">सहायता</a></nav>
   <div className="ry-top-actions"><span className={'service-state '+(health==='online'?'online':'')}><i className="ry-service-dot" aria-hidden="true"/>{health==='online'?'सेवा चालू है':health==='offline'?'सेवा बंद है':'जाँच हो रही है'}</span><button className="ry-login-link ry-driver-direct" type="button" onClick={()=>onChooseRole('driver')}><Icon name="car" size={16}/> ड्राइवर लॉगिन</button></div>
  </div>
 </header>;
}
