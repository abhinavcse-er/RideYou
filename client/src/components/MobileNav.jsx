const items=[['home','⌂','होम'],['vehicles','🚘','गाड़ियाँ'],['booking','＋','बुकिंग'],['workspace','▣','खाता'],['help','?','मदद']];
export default function MobileNav(){
 return <nav className="ry-mobile-nav" aria-label="मोबाइल नेविगेशन">
  {items.map(([id,icon,label])=><a key={id} href={'#'+id}><span aria-hidden="true">{icon}</span><small>{label}</small></a>)}
 </nav>;
}
