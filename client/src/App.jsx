import { useEffect } from 'react';
import SiteHeader from './components/SiteHeader.jsx';
import MobileNav from './components/MobileNav.jsx';
import WelcomeBanner from './components/WelcomeBanner.jsx';
import SiteFooter from './components/SiteFooter.jsx';
import HeroSection from './components/HeroSection.jsx';
import HowItWorks from './components/HowItWorks.jsx';
import VehicleSection from './components/VehicleSection.jsx';
import BookingSection from './components/BookingSection.jsx';
import AccountSection from './components/AccountSection.jsx';
import HelpSection from './components/HelpSection.jsx';
import useRideYou from './hooks/useRideYou.js';

export default function App(){
 const ride=useRideYou();
 useEffect(()=>{
  const requested=new URLSearchParams(window.location.search).get('workspace');
  if(requested==='driver'){
   ride.setWorkspace('driver');
   window.requestAnimationFrame(()=>document.getElementById('workspace')?.scrollIntoView({behavior:'smooth'}));
  }
 },[]);
 const openWorkspace=(role)=>{
  ride.setWorkspace(role);
  ride.setAuthStep('email');
  ride.setOtp('');
  ride.setError('');
  ride.setNotice('');
  document.getElementById('workspace')?.scrollIntoView({behavior:'smooth'});
 };
 return <main className="app-shell">
  <WelcomeBanner/>
  <SiteHeader health={ride.health} onChooseRole={openWorkspace}/>
  <HeroSection onChooseRole={openWorkspace}/>
  <VehicleSection vehicles={ride.vehicles} loading={ride.loading} error={ride.error} selected={ride.selected} onSelect={id=>ride.setSelected(id)} onRefresh={ride.refreshVehicles} refreshing={ride.vehiclesRefreshing}/>
  <BookingSection booking={ride.booking} setBooking={ride.setBooking} chosen={ride.chosen} submitBooking={ride.submitBooking} error={ride.error} notice={ride.notice} reference={ride.reference} selected={ride.selected} submitting={ride.submitting} customerToken={ride.customerToken} customerUser={ride.customerUser}/>
  <HowItWorks/>
  <AccountSection {...ride}/>
  <HelpSection submitSupportRequest={ride.submitSupportRequest}/>
  <SiteFooter/>
  <MobileNav onChooseRole={openWorkspace}/>
 </main>;
}
