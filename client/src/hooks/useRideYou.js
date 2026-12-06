import { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api.js';
import { authClient } from '../services/auth.js';
import { initialBooking } from '../utils/format.js';
import { compressVehiclePhoto } from '../utils/compressVehiclePhoto.js';

export default function useRideYou(){
 const [vehicles,setVehicles]=useState([]),[selected,setSelected]=useState(''),[booking,setBooking]=useState(initialBooking),[vehiclesRefreshing,setVehiclesRefreshing]=useState(false);
 const [notice,setNotice]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(true),[submitting,setSubmitting]=useState(false);
 const [reference,setReference]=useState(''),[lookupPhone,setLookupPhone]=useState(''),[statusResult,setStatusResult]=useState(null);
 const [customerToken,setCustomerToken]=useState(()=>localStorage.getItem('rideyou_customer_token')||''),[customerBookings,setCustomerBookings]=useState([]),[customerBusy,setCustomerBusy]=useState(false),[customerError,setCustomerError]=useState(''),[customerUser,setCustomerUser]=useState(null),[issuedCustomerKey,setIssuedCustomerKey]=useState(''),[customerMode,setCustomerMode]=useState('register'),[customerRegistration,setCustomerRegistration]=useState({name:'',phone:''});
 const [workspace,setWorkspace]=useState('customer'),[session,setSession]=useState(null),[authEmail,setAuthEmail]=useState(''),[otp,setOtp]=useState(''),[authStep,setAuthStep]=useState('email'),[authBusy,setAuthBusy]=useState(false);
 const [ownerMode,setOwnerMode]=useState('register'),[ownerRegistration,setOwnerRegistration]=useState({fullName:'',businessName:'',phone:''});
 const [ownerData,setOwnerData]=useState(null),[ownerVehicles,setOwnerVehicles]=useState([]),[vehicleForm,setVehicleForm]=useState({vehicleName:'',vehicleClass:'sedan',registrationNumber:'',seats:4,baseFare:''}),[vehiclePhoto,setVehiclePhoto]=useState(null),[vehiclePhoto2,setVehiclePhoto2]=useState(null),[health,setHealth]=useState('checking');
 const [adminData,setAdminData]=useState(null),[adminLoading,setAdminLoading]=useState(false),[adminError,setAdminError]=useState(''),[adminBusy,setAdminBusy]=useState(false),[adminToken,setAdminToken]=useState(()=>sessionStorage.getItem('rideyou_admin_token')||''),[adminUser,setAdminUser]=useState(()=>{try{return JSON.parse(sessionStorage.getItem('rideyou_admin_user')||'null');}catch{return null;}}),[adminLoginBusy,setAdminLoginBusy]=useState(false),[adminLoginError,setAdminLoginError]=useState('');
 const chosen=useMemo(()=>vehicles.find(v=>v.id===selected),[vehicles,selected]),token=session?.access_token;

 async function loadVehicles({refresh=false}={}){
  if(refresh)setVehiclesRefreshing(true);
  try{
   const data=await api('/api/vehicles',{cache:'no-store'});
   const items=Array.isArray(data.vehicles)?data.vehicles:[];
   setVehicles(items);
   setError('');
   if(selected&&!items.some(item=>item.id===selected))setSelected('');
   return true;
  }catch(e){setError(e.message);return false;}
  finally{setLoading(false);if(refresh)setVehiclesRefreshing(false);}
 }
 async function refreshVehicles(){return loadVehicles({refresh:true});}
 useEffect(()=>{
  let active=true,checking=false,vehiclesLoaded=false;
  const checkHealth=async()=>{
   if(checking)return;checking=true;
   try{await api('/api/health');if(!active)return;setHealth('online');if(!vehiclesLoaded){vehiclesLoaded=await loadVehicles();}}
   catch{if(active)setHealth('offline');}
   finally{checking=false;}
  };
  checkHealth();const healthTimer=setInterval(checkHealth,20000);
  if(authClient){
   authClient.auth.getSession().then(({data})=>{if(active)setSession(data.session);});
   const {data:{subscription}}=authClient.auth.onAuthStateChange((_event,next)=>setSession(next));
   return()=>{active=false;clearInterval(healthTimer);subscription.unsubscribe();};
  }
  return()=>{active=false;clearInterval(healthTimer);};
 },[]);

 useEffect(()=>{
  if(!token){setOwnerData(null);setOwnerVehicles([]);return;}
  if(workspace==='owner'){
   Promise.all([api('/api/owners/me',{},token),api('/api/owners/vehicles',{},token)])
    .then(([owner,items])=>{setOwnerData(owner.owner);setOwnerVehicles(items.vehicles||[]);setError('');})
    .catch(e=>{setOwnerData(null);setOwnerVehicles([]);setError(e.message);});
  }
 },[token,workspace]);
 useEffect(()=>{if(workspace!=='admin'||!adminToken)return;refreshAdmin();const timer=setInterval(()=>refreshAdmin(),30000);return()=>clearInterval(timer);},[workspace,adminToken]);
 useEffect(()=>{if(workspace!=='customer'||!statusResult?.reference||!reference||!lookupPhone)return;let active=true;const poll=async()=>{try{const data=await api('/api/bookings/'+encodeURIComponent(reference.trim())+'?phone='+encodeURIComponent(lookupPhone));if(active)setStatusResult(data.booking);}catch{}};const timer=setInterval(poll,20000);return()=>{active=false;clearInterval(timer);};},[workspace,statusResult?.reference,reference,lookupPhone]);

 async function refreshAdmin(){if(!adminToken)return;setAdminLoading(true);setAdminError('');try{await api('/api/admin/me',{},adminToken);const result=await api('/api/admin/dashboard',{},adminToken);setAdminData(result);}catch(e){setAdminData(null);setAdminError(e.message);if(/session|login|expire/i.test(e.message))logoutAdmin();}finally{setAdminLoading(false);}}
 async function adminAction(path,body){setAdminBusy(true);setAdminError('');try{await api(path,{method:'PATCH',body:JSON.stringify(body)},adminToken);await refreshAdmin();}catch(e){setAdminError(e.message);}finally{setAdminBusy(false);}}
 async function adminLogin(admin,password){
  setAdminLoginBusy(true);setAdminLoginError('');
  try{
   const result=await api('/api/admin/login',{method:'POST',body:JSON.stringify({admin,password})});
   sessionStorage.setItem('rideyou_admin_token',result.token);
   sessionStorage.setItem('rideyou_admin_user',JSON.stringify(result.admin));
   setAdminToken(result.token);setAdminUser(result.admin);
   await api('/api/admin/me',{},result.token);
   const dashboard=await api('/api/admin/dashboard',{},result.token);
   setAdminData(dashboard);setAdminError('');return true;
  }catch(e){setAdminLoginError(e.message);return false;}finally{setAdminLoginBusy(false);}
 }
 function logoutAdmin(){
  sessionStorage.removeItem('rideyou_admin_token');sessionStorage.removeItem('rideyou_admin_user');
  setAdminToken('');setAdminUser(null);setAdminData(null);setAdminError('');setAdminLoginError('');
 }
 async function quoteBooking(id,fare){return adminAction('/api/admin/bookings/'+id+'/quote',{fare});}
 async function assignBooking(id,value){return adminAction('/api/admin/bookings/'+id+'/assign',{vehicleId:value.vehicleId,driverId:value.driverId,rideEndAt:new Date(value.endAt).toISOString()});}
 async function updateTripStatus(id,status){return adminAction('/api/admin/bookings/'+id+'/status',{status});}
 async function verifyOwner(id,status){return adminAction('/api/admin/owners/'+id+'/verification',{status});}
 async function approveVehicle(id,status,vehicleClass){await adminAction('/api/admin/vehicles/'+id+'/approval',{status,vehicleClass});await loadVehicles({refresh:true});}
 async function addDriver(value){setAdminBusy(true);setAdminError('');try{const result=await api('/api/admin/drivers',{method:'POST',body:JSON.stringify(value)},adminToken);await refreshAdmin();return result;}catch(e){setAdminError(e.message);return null;}finally{setAdminBusy(false);}}
 async function resetCustomerKey(id){
  setAdminBusy(true);setAdminError('');
  try{const result=await api('/api/admin/customers/'+id+'/reset-key',{method:'POST'},adminToken);await refreshAdmin();return result;}
  catch(e){setAdminError(e.message);return null;}finally{setAdminBusy(false);}
 }
 async function resetDriverKey(id){
  setAdminBusy(true);setAdminError('');
  try{const result=await api('/api/admin/drivers/'+id+'/reset-key',{method:'POST'},adminToken);await refreshAdmin();return result;}
  catch(e){setAdminError(e.message);return null;}finally{setAdminBusy(false);}
 }

 async function addAdminVehicle(value){
  setAdminBusy(true);setAdminError('');
  let uploadedPath=null;
  try{
   const {photo,...vehicle}=value;
   let photoPath=null;
   if(photo){
    if(!authClient)throw new Error('Vehicle photo upload ke liye Supabase public client config missing hai.');
    const compressed=await compressVehiclePhoto(photo);
    const signed=await api('/api/admin/vehicles/photo-upload-url',{method:'POST'},adminToken);
    const {error:uploadError}=await authClient.storage.from('vehicle-photos').uploadToSignedUrl(
     signed.path,signed.token,compressed,{contentType:'image/webp',cacheControl:'31536000'}
    );
    if(uploadError)throw uploadError;
    uploadedPath=signed.path;
    photoPath=signed.path;
   }
   await api('/api/admin/vehicles',{method:'POST',body:JSON.stringify({
    ...vehicle,baseFare:vehicle.baseFare===''?null:vehicle.baseFare,photoPath
   })},adminToken);
   await refreshAdmin();
   await loadVehicles({refresh:true});
   return true;
  }catch(e){
   if(uploadedPath){
    try{await api('/api/admin/vehicles/photo',{method:'DELETE',body:JSON.stringify({photoPath:uploadedPath})},adminToken);}catch{}
   }
   setAdminError(e.message);
   return false;
  }finally{setAdminBusy(false);}
 }
 async function claimDriver(id){return adminAction('/api/admin/drivers/'+id+'/claim',{});}
 async function updateAdminVehicle(id,value){setAdminBusy(true);setAdminError('');try{await api('/api/admin/vehicles/'+id,{method:'PATCH',body:JSON.stringify(value)},adminToken);await refreshAdmin();await loadVehicles({refresh:true});}catch(e){setAdminError(e.message);}finally{setAdminBusy(false);}}
 async function deleteAdminVehicle(id){if(!window.confirm('Is gaadi ko delete karna hai?'))return;setAdminBusy(true);setAdminError('');try{await api('/api/admin/vehicles/'+id,{method:'DELETE'},adminToken);await refreshAdmin();await loadVehicles({refresh:true});}catch(e){setAdminError(e.message);}finally{setAdminBusy(false);}}
 async function updateAdminDriver(id,value){setAdminBusy(true);setAdminError('');try{await api('/api/admin/drivers/'+id,{method:'PATCH',body:JSON.stringify(value)},adminToken);await refreshAdmin();}catch(e){setAdminError(e.message);}finally{setAdminBusy(false);}}
 async function deleteAdminDriver(id){if(!window.confirm('Is driver ko delete karna hai?'))return;setAdminBusy(true);setAdminError('');try{await api('/api/admin/drivers/'+id,{method:'DELETE'},adminToken);await refreshAdmin();}catch(e){setAdminError(e.message);}finally{setAdminBusy(false);}}

 async function registerCustomer(payload){
  setCustomerBusy(true);setCustomerError('');setIssuedCustomerKey('');
  try{
   const result=await api('/api/customers/register',{method:'POST',body:JSON.stringify(payload)});
   setCustomerToken(result.token);localStorage.setItem('rideyou_customer_token',result.token);
   setCustomerUser(result.customer);setIssuedCustomerKey(result.accessKey||'');
   await loadCustomerBookings(result.token);return result;
  }catch(e){setCustomerError(e.message);return null;}finally{setCustomerBusy(false);}
 }
 async function submitBooking(e){
  e.preventDefault();setError('');setNotice('');
  if(!customerToken){setError('Booking se pehle Account Centre mein Customer register ya sign in karein.');return;}
  if(!selected){setError('Pehle ek gaadi select karein.');return;}
  setSubmitting(true);
  try{const result=await api('/api/bookings',{method:'POST',body:JSON.stringify({...booking,vehicleId:selected})},customerToken);setReference(result.reference);setCustomerUser(result.customer);setNotice('Booking request receive ho gayi. Aapke account mein save ho gayi hai.');setBooking(initialBooking);await loadCustomerBookings(customerToken);}
  catch(e){setError(e.message);}finally{setSubmitting(false);}
 }
 async function acceptCustomerQuote(referenceValue){setCustomerError('');try{await api('/api/bookings/'+encodeURIComponent(referenceValue)+'/accept',{method:'POST'},customerToken);await loadCustomerBookings();}catch(e){setCustomerError(e.message);}}
 async function loadCustomerBookings(activeToken=customerToken){
  if(!activeToken)return;setCustomerBusy(true);setCustomerError('');
  try{const result=await api('/api/customers/bookings',{},activeToken);setCustomerBookings(result.bookings||[]);if(result.customer)setCustomerUser(result.customer);}
  catch(e){setCustomerError(e.message);if(/session|login/i.test(e.message)){localStorage.removeItem('rideyou_customer_token');setCustomerToken('');setCustomerUser(null);}}
  finally{setCustomerBusy(false);}
 }
 async function loginCustomer(payload){
  setCustomerBusy(true);setCustomerError('');setIssuedCustomerKey('');
  try{
   const result=await api('/api/customers/login',{method:'POST',body:JSON.stringify(payload)});
   setCustomerToken(result.token);localStorage.setItem('rideyou_customer_token',result.token);
   setCustomerUser(result.customer);await loadCustomerBookings(result.token);return result;
  }catch(e){setCustomerError(e.message);return null;}finally{setCustomerBusy(false);}
 }
 async function logoutCustomer(){try{if(customerToken)await api('/api/customers/logout',{method:'POST'},customerToken);}catch{}localStorage.removeItem('rideyou_customer_token');setCustomerToken('');setCustomerBookings([]);setCustomerUser(null);setCustomerError('');setIssuedCustomerKey('');}
 useEffect(()=>{if(customerToken)loadCustomerBookings(customerToken);},[]);
 useEffect(()=>{if(!customerToken)return;const timer=setInterval(()=>loadCustomerBookings(customerToken),20000);return()=>clearInterval(timer);},[customerToken]);

 async function sendOtp(e){
  e.preventDefault();
  if(!authClient){setError('Supabase URL aur publishable/anon key configure honi chahiye.');return;}
  const email=String(authEmail||'').trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setError('Valid email address enter karein.');return;}
  if(workspace==='customer'&&customerMode==='register'){
   if(!customerRegistration.name.trim()||! /^[6-9]\d{9}$/.test(customerRegistration.phone)){setError('Naam aur valid 10-digit mobile number enter karein.');return;}
  }
  if(workspace==='owner'&&ownerMode==='register'){
   if(!ownerRegistration.fullName.trim()||!ownerRegistration.businessName.trim()){setError('Full name aur business/owner name enter karein.');return;}
   if(!/^[6-9]\d{9}$/.test(ownerRegistration.phone)){setError('Valid 10-digit mobile number enter karein.');return;}
  }
  setAuthBusy(true);setError('');setNotice('');
  try{
   const shouldCreateUser=(workspace==='owner'&&ownerMode==='register')||(workspace==='customer'&&customerMode==='register');
   // GitHub Pages serves the app from /RideYou/, not from the domain root.
   // Explicitly return email confirmations to the deployed app path.
   const emailRedirectTo=new URL(import.meta.env.BASE_URL||'/',window.location.origin).toString();
   const {error:e}=await authClient.auth.signInWithOtp({
    email,
    options:{shouldCreateUser,emailRedirectTo},
   });
   if(e)throw e;
   setAuthEmail(email);setAuthStep('otp');setNotice('Email par verification code bhej diya gaya hai. Inbox aur spam folder check karein.');
  }catch(e){setError(e.message);}finally{setAuthBusy(false);}
 }
 async function verifyOtp(e){
  e.preventDefault();if(!authClient)return;
  setAuthBusy(true);setError('');setNotice('');
  try{
   const email=String(authEmail||'').trim().toLowerCase();
   const {error:e}=await authClient.auth.verifyOtp({email,token:otp,type:'email'});
   if(e)throw e;
   const {data,error:sessionError}=await authClient.auth.getSession();if(sessionError)throw sessionError;
   const verifiedSession=data.session;if(!verifiedSession)throw new Error('Verified session nahi mila. Dobara code verify karein.');
   setSession(verifiedSession);
   if(workspace==='customer'){
    const payload=customerMode==='register'?customerRegistration:{};
    const result=await api('/api/customers/email-session',{method:'POST',body:JSON.stringify(payload)},verifiedSession.access_token);
    setCustomerToken(result.token);localStorage.setItem('rideyou_customer_token',result.token);setCustomerUser(result.customer);setCustomerError('');await loadCustomerBookings(result.token);setNotice('Customer login successful.');
   }else if(workspace==='owner'&&ownerMode==='register'){
    const result=await api('/api/owners/register',{method:'POST',body:JSON.stringify({...ownerRegistration,email})},verifiedSession.access_token);
    setOwnerData(result.owner);setOwnerVehicles([]);setError('');setNotice(result.message||'Owner account register ho gaya hai.');
   }else if(workspace==='owner'){
    const [owner,items]=await Promise.all([api('/api/owners/me',{},verifiedSession.access_token),api('/api/owners/vehicles',{},verifiedSession.access_token)]);
    setOwnerData(owner.owner);setOwnerVehicles(items.vehicles||[]);setNotice('Owner login successful.');
   }else if(workspace==='admin'){
    await api('/api/admin/me',{},verifiedSession.access_token);
    const result=await api('/api/admin/dashboard',{},verifiedSession.access_token);
    setAdminData(result);setAdminError('');setNotice('Admin login successful.');
   }
   setAuthStep('email');setOtp('');
  }catch(e){setError(e.message);}finally{setAuthBusy(false);}
 }
 async function addVehicle(e){
  e.preventDefault();setError('');setNotice('');
  let uploadedPath=null;const uploadedPaths=[];
  try{
   let photoPath=null,photoPath2=null;
   if(vehiclePhoto){
    if(!session?.user?.id||!authClient)throw new Error('Photo upload ke liye owner email se login karein.');
    const compressed=await compressVehiclePhoto(vehiclePhoto);
    uploadedPath=session.user.id+'/'+crypto.randomUUID()+'.webp';
    const {error:uploadError}=await authClient.storage.from('vehicle-photos').upload(uploadedPath,compressed,{contentType:'image/webp',cacheControl:'31536000',upsert:false});
    if(uploadError)throw uploadError;uploadedPaths.push(uploadedPath);photoPath=uploadedPath;
   }
   if(vehiclePhoto2){
    if(!session?.user?.id||!authClient)throw new Error('Photo upload ke liye owner email se login karein.');
    const compressed=await compressVehiclePhoto(vehiclePhoto2);photoPath2=session.user.id+'/'+crypto.randomUUID()+'.webp';
    const {error:uploadError}=await authClient.storage.from('vehicle-photos').upload(photoPath2,compressed,{contentType:'image/webp',cacheControl:'31536000',upsert:false});
    if(uploadError)throw uploadError;uploadedPaths.push(photoPath2);
   }
   const result=await api('/api/owners/vehicles',{method:'POST',body:JSON.stringify({...vehicleForm,photoPath,photoPath2})},token);
   setOwnerVehicles(items=>[result.vehicle,...items]);
   setVehicleForm({vehicleName:'',vehicleClass:'sedan',registrationNumber:'',seats:4,baseFare:''});
   setVehiclePhoto(null);setVehiclePhoto2(null);
   setNotice('Gaadi ki details aur photo review ke liye submit ho gayi hain.');
  }catch(e){
   if(uploadedPaths.length&&authClient){try{await authClient.storage.from('vehicle-photos').remove(uploadedPaths);}catch{}}
   setError(e.message);
  }
 }
 async function updateOwnerVehicle(id,value){setAuthBusy(true);setError('');setNotice('');try{await api('/api/owners/vehicles/'+id,{method:'PATCH',body:JSON.stringify(value)},token);const items=await api('/api/owners/vehicles',{},token);setOwnerVehicles(items.vehicles||[]);setNotice('गाड़ी की जानकारी अपडेट हो गई है। Admin की जाँच के बाद बदलाव दिखेंगे।');}catch(e){setError(e.message);}finally{setAuthBusy(false);}}
 async function deleteOwnerVehicle(id){if(!window.confirm('इस गाड़ी को हटाना है?'))return;setAuthBusy(true);setError('');try{await api('/api/owners/vehicles/'+id,{method:'DELETE'},token);setOwnerVehicles(items=>items.filter(v=>v.id!==id));setNotice('गाड़ी हटा दी गई है।');}catch(e){setError(e.message);}finally{setAuthBusy(false);}}
 async function submitSupportRequest(payload){
  return api('/api/support',{method:'POST',body:JSON.stringify(payload)});
 }
 async function checkBooking(e){e.preventDefault();setError('');setStatusResult(null);try{const data=await api('/api/bookings/'+encodeURIComponent(reference.trim())+'?phone='+encodeURIComponent(lookupPhone));setStatusResult(data.booking);}catch(e){setError(e.message);}}
 async function acceptQuote(){setError('');try{const result=await api('/api/bookings/'+encodeURIComponent(reference.trim())+'/accept',{method:'POST',body:JSON.stringify({phone:lookupPhone})});setStatusResult(v=>({...v,...result.booking}));setNotice('Fare accepted. Admin will assign the vehicle and driver.');}catch(e){setError(e.message);}}
 return {vehicles,selected,setSelected,booking,setBooking,notice,setNotice,error,setError,loading,vehiclesRefreshing,refreshVehicles,submitting,reference,setReference,lookupPhone,setLookupPhone,statusResult,customerToken,customerBookings,customerBusy,customerError,customerUser,issuedCustomerKey,setIssuedCustomerKey,customerMode,setCustomerMode,customerRegistration,setCustomerRegistration,loginCustomer,registerCustomer,logoutCustomer,loadCustomerBookings,acceptCustomerQuote,workspace,setWorkspace,session,authEmail,setAuthEmail,otp,setOtp,authStep,setAuthStep,authBusy,ownerMode,setOwnerMode,ownerRegistration,setOwnerRegistration,ownerData,ownerVehicles,vehicleForm,setVehicleForm,vehiclePhoto,setVehiclePhoto,vehiclePhoto2,setVehiclePhoto2,health,chosen,submitBooking,sendOtp,verifyOtp,addVehicle,updateOwnerVehicle,deleteOwnerVehicle,checkBooking,acceptQuote,authClient,adminData,adminLoading,adminError,adminBusy,adminToken,adminUser,adminLoginBusy,adminLoginError,adminLogin,logoutAdmin,refreshAdmin,quoteBooking,assignBooking,updateTripStatus,verifyOwner,approveVehicle,addDriver,resetCustomerKey,resetDriverKey,addAdminVehicle,claimDriver,updateAdminVehicle,deleteAdminVehicle,updateAdminDriver,deleteAdminDriver,submitSupportRequest};
}
