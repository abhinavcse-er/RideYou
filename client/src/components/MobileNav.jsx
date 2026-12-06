const items=[['home','⌂','होम'],['vehicles','🚘','गाड़ियाँ'],['booking','＋','बुकिंग'],['workspace','▣','खाता'],['help','?','मदद']];
export default function MobileNav({onChooseRole=()=>{}}){
 return <nav className="ry-mobile-nav" aria-label="मोबाइल नेविगेशन">
  {items.slice(0,3).map(([id,icon,label])=><a key={id} href={'#'+id}><span aria-hidden="true">{icon}</span><small>{label}</small></a>)}
  <button type="button" onClick={()=>onChooseRole('driver')} aria-label="ड्राइवर लॉगिन"><span aria-hidden="true">🚘</span><small>ड्राइवर</small></button>
  {items.slice(3).map(([id,icon,label])=><a key={id} href={'#'+id}><span aria-hidden="true">{icon}</span><small>{label}</small></a>)}
 </nav>;
}
