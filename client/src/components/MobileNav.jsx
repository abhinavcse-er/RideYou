import Icon from './Icon.jsx';
const items=[['home','home','होम'],['vehicles','car','गाड़ियाँ'],['booking','plus','बुकिंग'],['workspace','user','खाता'],['help','help','मदद']];
export default function MobileNav({onChooseRole=()=>{}}){
 return <nav className="ry-mobile-nav" aria-label="मोबाइल नेविगेशन">
  {items.slice(0,3).map(([id,icon,label])=><a key={id} href={'#'+id}><Icon name={icon} size={20}/><small>{label}</small></a>)}
  <button type="button" onClick={()=>onChooseRole('driver')} aria-label="ड्राइवर लॉगिन"><Icon name="car" size={20}/><small>ड्राइवर</small></button>
  {items.slice(3).map(([id,icon,label])=><a key={id} href={'#'+id}><Icon name={icon} size={20}/><small>{label}</small></a>)}
 </nav>;
}
