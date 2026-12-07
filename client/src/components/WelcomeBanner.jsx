import Icon from './Icon.jsx';
import { useEffect, useState } from 'react';

export default function WelcomeBanner(){
  const [open,setOpen]=useState(true);
  useEffect(()=>{
    if(!open)return;
    const previous=document.body.style.overflow;
    document.body.style.overflow='hidden';
    const onKey=(event)=>{if(event.key==='Escape')setOpen(false);};
    window.addEventListener('keydown',onKey);
    return ()=>{
      document.body.style.overflow=previous;
      window.removeEventListener('keydown',onKey);
    };
  },[open]);
  if(!open)return null;
  return <div className="ry-welcome-backdrop" role="dialog" aria-modal="true" aria-labelledby="ry-welcome-title">
    <section className="ry-welcome-card">
      <button className="ry-welcome-close" type="button" onClick={()=>setOpen(false)} aria-label="बंद करें"><Icon name="close" size={18}/></button>
      <div className="ry-welcome-brand"><span className="ry-welcome-mark"><Icon name="car" size={28}/></span><span>Ride<span>You</span><small>SAFE · SIMPLE · RELIABLE</small></span></div>
      <span className="ry-welcome-eyebrow">BIHAR KI APNI BOOKING SERVICE</span>
      <h1 id="ry-welcome-title">आपका सफर,<br/><em>हमारी जिम्मेदारी।</em></h1>
      <p>चार पहिया गाड़ी बुक करें, अपनी गाड़ी जोड़ें और हर बुकिंग की जानकारी एक ही जगह पाएँ।</p>
      <div className="ry-welcome-actions">
        <a href="#vehicles" onClick={()=>setOpen(false)}>गाड़ी खोजें <b><Icon name="arrow" size={17}/></b></a>
        <button type="button" onClick={()=>setOpen(false)}>आगे बढ़ें</button>
      </div>
      <small className="ry-welcome-note">ग्राहक · गाड़ी मालिक · ड्राइवर · एडमिन</small>
    </section>
  </div>;
}
