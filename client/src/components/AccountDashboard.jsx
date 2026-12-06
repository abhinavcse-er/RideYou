import CustomerPortal from './customer/CustomerPortal.jsx';
import DriverPortal from './DriverPortal.jsx';
import AdminPortal from './AdminPortal.jsx';

const roles=[
  {id:'customer',number:'01',title:'Customer',description:'Book rides and follow every trip',icon:'↗'},
  {id:'driver',number:'02',title:'Driver',description:'Login and manage assigned trips',icon:'🚘'},
  {id:'admin',number:'03',title:'Admin',description:'MD Kaif · Sujeet Kumar — Manage bookings and operations',icon:'⌘'},
];

function RoleIcon({id}){
 const shapes={
  customer:<><circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/></>,
  driver:<><path d="m5 11 1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11"/><path d="M3 11h18v7H3zM6 18v2m12-2v2"/></>,
  admin:<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></>,
 };
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[id]}</svg>;
}

export default function AccountDashboard(props){
  const {workspace,setWorkspace,setError,setNotice}=props;
  const active=roles.find(role=>role.id===workspace)||roles[0];
  const changeRole=(role)=>{
    setWorkspace(role);
    setError('');
    setNotice('');
  };
  const descriptions={
    customer:'Book a four-wheeler and follow your journey.',
    driver:'Driver login for assigned rides, trip start and trip completion.',
    admin:'Restricted operations access for provisioned RideYou administrators only.',
  };
  return <section className="account-section" id="workspace">
    <div className="section-wrap account-dashboard">
      <header className="account-intro">
        <div>
          <span className="eyebrow">RIDEYOU ACCOUNT CENTRE</span>
          <h2>One place.<br/><em>Every journey.</em></h2>
        </div>
        <p>Customers can book rides, Drivers can manage assigned trips, and Admins can manage RideYou operations.</p>
      </header>
      <div className="account-hub">
        <aside className="account-role-rail">
          <div className="account-brand-lockup"><span className="account-brand-mark">R</span><div><b>RideYou</b><small>ACCOUNT HUB</small></div></div>
          <div className="account-rail-label">CHOOSE YOUR SPACE</div>
          <nav className="account-role-list" aria-label="Account type">
            {roles.map(role=><button type="button" key={role.id} className={workspace===role.id?'selected':''} onClick={()=>changeRole(role.id)} aria-pressed={workspace===role.id}>
              <span className="account-role-number">{role.number}</span>
              <span className="account-role-copy"><b>{role.title}</b><small>{role.description}</small></span>
              <span className="account-role-icon"><RoleIcon id={role.id}/></span>
            </button>)}
          </nav>
          <div className="account-rail-note"><span>●</span><div><b>Private by design</b><small>Each role can access only its permitted workspace.</small></div></div>
        </aside>
        <main className="account-workspace">
          <div className="account-workspace-head">
            <div><span className="account-kicker">ACCOUNT WORKSPACE / {active.number}</span><h3>{active.title}</h3><p>{descriptions[workspace]||descriptions.customer}</p></div>
            <span className="account-security-badge"><i/> SECURE ACCESS</span>
          </div>
          <div className="account-workspace-content">
            {workspace==='admin' ? <AdminPortal {...props}/> : workspace==='driver' ? <DriverPortal {...props}/> : <CustomerPortal {...props}/>}
          </div>
          <footer className="account-workspace-foot"><span>RIDEYOU · BIHAR, INDIA</span><span>Driver access is limited to Admin-verified accounts.</span></footer>
        </main>
      </div>
      <div className="account-bottom-note"><span>Need help?</span> Contact the RideYou Booking Manager for account assistance.</div>
    </div>
  </section>;
}
