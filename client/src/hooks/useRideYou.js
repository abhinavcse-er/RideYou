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
 const [workspace,setWorkspace]=useState('customer'),[health,setHealth]=useState('checking');
 const [adminData,setAdminData]=useState(null),[adminLoading,setAdminLoading]=useState(false),[adminError,setAdminError]=useState(''),[adminBusy,setAdminBusy]=useState(false),[adminToken,setAdminToken]=useState(()=>sessionStorage.getItem('rideyou_admin_token')||''),[adminUser,setAdminUser]=useState(()=>{try{return JSON.parse(sessionStorage.getItem('rideyou_admin_user')||'null');}catch{return null;}}),[adminLoginBusy,setAdminLoginBusy]=useState(false),[adminLoginError,setAdminLoginError]=useState('');
 const chosen=useMemo(()=>vehicles.find(v=>v.id===selected),[vehicles,selected]);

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
   if(checking)return;
   checking=true;
   try{
    await api('/api/health');
    if(!active)return;
    setHealth('online');
    if(!vehiclesLoaded)vehiclesLoaded=await loadVehicles();
   }catch{
    if(active)setHealth('offline');
   }finally{checking=false;}
  };
  checkHealth();
  const healthTimer=setInterval(checkHealth,20000);
  return()=>{active=false;clearInterval(healthTimer);};
 },[]);

 useEffect(()=>{if(workspace!=='admin'||!adminToken)return;refreshAdmin();const timer=setInterval(()=>refreshAdmin(),30000);return()=>clearInterval(timer);},[workspace,adminToken]);
 useEffect(()=>{if(workspace!=='customer'||!statusResult?.reference||!reference||!lookupPhone)return;let active=true;const poll=async()=>{try{const data=await api('/api/bookings/'+encodeURIComponent(reference.trim())+'?phone='+encodeURIComponent(lookupPhone));if(active)setStatusResult(data.booking);}catch{}};const timer=setInterval(poll,20000);return()=>{active=false;clearInterval(timer);};},[workspace,statusResult?.reference,reference,lookupPhone]);

 async function refreshAdmin(){if(!adminToken)return;setAdminLoading(true);setAdminError('');try{await api('/api/admin/me',{},adminToken);const result=await api('/api/admin/dashboard',{},adminToken);setAdminData(result);}catch(e){setAdminData(null);setAdminError(e.message);if(/session|login|expire/i.test(e.message))logoutAdmin();}finally{setAdminLoading(false);}}
 async function adminAction(path,body){setAdminBusy(true);setAdminError('');try{await api(path,{method:'PATCH',body:JSON.stringify(body)},adminToken);await refreshAdmin();return {ok:true};}catch(e){setAdminError(e.message);return {ok:false,error:e.message||'Request complete nahi hui.'};}finally{setAdminBusy(false);}}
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
 async function assignBooking(id,value){return adminAction('/api/admin/bookings/'+id+'/assign',{vehicleId:value.vehicleId,driverId:value.driverId,rideEndAt:value.endAt});}
 async function updateTripStatus(id,status){return adminAction('/api/admin/bookings/'+id+'/status',{status});}
 async function verifyAdminCompletion(id,code){
  setAdminBusy(true);setAdminError('');
  try{await api('/api/admin/bookings/'+id+'/verify-completion',{method:'POST',body:JSON.stringify({code})},adminToken);await refreshAdmin();return true;}
  catch(e){setAdminError(e.message);return false;}finally{setAdminBusy(false);}
 }
 async function deleteAdminBooking(id){if(!window.confirm('Is booking ko permanently delete karna hai? Yeh action undo nahi hoga.'))return;setAdminBusy(true);setAdminError('');try{await api('/api/admin/bookings/'+id,{method:'DELETE'},adminToken);await refreshAdmin();}catch(e){setAdminError(e.message);}finally{setAdminBusy(false);}}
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

 async function submitSupportRequest(payload){
  return api('/api/support',{method:'POST',body:JSON.stringify(payload)});
 }
 async function checkBooking(e){e.preventDefault();setError('');setStatusResult(null);try{const data=await api('/api/bookings/'+encodeURIComponent(reference.trim())+'?phone='+encodeURIComponent(lookupPhone));setStatusResult(data.booking);}catch(e){setError(e.message);}}
 async function acceptQuote(){setError('');try{const result=await api('/api/bookings/'+encodeURIComponent(reference.trim())+'/accept',{method:'POST',body:JSON.stringify({phone:lookupPhone})});setStatusResult(v=>({...v,...result.booking}));setNotice('Fare accepted. Admin will assign the vehicle and driver.');}catch(e){setError(e.message);}}
 return {vehicles,selected,setSelected,booking,setBooking,notice,setNotice,error,setError,loading,vehiclesRefreshing,refreshVehicles,submitting,reference,setReference,lookupPhone,setLookupPhone,statusResult,customerToken,customerBookings,customerBusy,customerError,customerUser,issuedCustomerKey,setIssuedCustomerKey,customerMode,setCustomerMode,customerRegistration,setCustomerRegistration,loginCustomer,registerCustomer,logoutCustomer,loadCustomerBookings,acceptCustomerQuote,workspace,setWorkspace,health,chosen,submitBooking,checkBooking,acceptQuote,adminData,adminLoading,adminError,adminBusy,adminToken,adminUser,adminLoginBusy,adminLoginError,adminLogin,logoutAdmin,refreshAdmin,quoteBooking,assignBooking,updateTripStatus,deleteAdminBooking,verifyAdminCompletion,approveVehicle,addDriver,resetCustomerKey,resetDriverKey,addAdminVehicle,claimDriver,updateAdminVehicle,deleteAdminVehicle,updateAdminDriver,deleteAdminDriver,submitSupportRequest};
}
