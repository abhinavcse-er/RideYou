import { supabase } from '../../config/supabase.js';
import { hashPassword,verifyPassword,createSessionToken,hashSessionToken } from './customer.password.js';
function unavailable(){const e=new Error('Customer account service abhi available nahi hai.');e.status=503;return e;}

export async function registerCustomer({name,phone,password}){
 if(!supabase)throw unavailable();
 const {data:existing,error:lookupError}=await supabase.from('customer_accounts').select('id').eq('phone',phone).maybeSingle();
 if(lookupError)throw lookupError;
 if(existing){const e=new Error('Is mobile number par account pehle se hai. Login karein.');e.status=409;throw e;}
 const passwordHash=await hashPassword(password);
 const {data:created,error}=await supabase.from('customer_accounts').insert({full_name:name,phone,password_hash:passwordHash}).select('id,full_name,phone').single();
 if(!error)return created;
 if(error.code==='23505'){const e=new Error('Is mobile number par account pehle se hai. Login karein.');e.status=409;throw e;}
 throw error;
}

export async function getOrCreateCustomerByEmail({email,authUserId,name,phone}){
 if(!supabase)throw unavailable();
 let query=supabase.from('customer_accounts').select('id,full_name,phone,email,auth_user_id').eq('auth_user_id',authUserId).maybeSingle();
 let {data:customer,error}=await query;
 if(error)throw error;
 if(!customer){
  const found=await supabase.from('customer_accounts').select('id,full_name,phone,email,auth_user_id').eq('email',email).maybeSingle();
  if(found.error)throw found.error;
  customer=found.data;
 }
 // Existing phone-only accounts can be linked during the one-time registration flow.
 if(!customer&&phone){
  const found=await supabase.from('customer_accounts').select('id,full_name,phone,email,auth_user_id').eq('phone',phone).maybeSingle();
  if(found.error)throw found.error;
  customer=found.data;
 }
 if(customer){
  if(customer.auth_user_id&&customer.auth_user_id!==authUserId){
   const e=new Error('Ye customer account kisi doosre verified email se linked hai.');e.status=409;throw e;
  }
  const {data:linked,error:linkError}=await supabase.from('customer_accounts')
   .update({email,auth_user_id:authUserId})
   .eq('id',customer.id).select('id,full_name,phone,email,auth_user_id').single();
  if(linkError)throw linkError;
  return linked;
 }
 if(!name||!phone){
  const e=new Error('Customer account nahi mila. Pehle Create account karke naam aur mobile number add karein.');e.status=404;throw e;
 }
 const {data:created,error:createError}=await supabase.from('customer_accounts')
  .insert({full_name:name,phone,email,auth_user_id:authUserId,password_hash:null})
  .select('id,full_name,phone,email,auth_user_id').single();
 if(createError?.code==='23505'){
  const e=new Error('Is mobile number ya email se account pehle se bana hai. Sign in karein.');e.status=409;throw e;
 }
 if(createError)throw createError;
 return created;
}

export async function getOrCreateCustomer({name,phone,password}){
 if(!supabase)throw unavailable();
 const {data:existing,error:lookupError}=await supabase.from('customer_accounts').select('id,full_name,phone,password_hash').eq('phone',phone).maybeSingle();
 if(lookupError)throw lookupError;
 if(existing){if(!(await verifyPassword(password,existing.password_hash))){const e=new Error('Is mobile number ka account pehle se hai. Sahi password enter karein.');e.status=401;throw e;}return existing;}
 const passwordHash=await hashPassword(password);
 const {data:created,error}=await supabase.from('customer_accounts').insert({full_name:name,phone,password_hash:passwordHash}).select('id,full_name,phone,password_hash').single();
 if(!error)return created;
 if(error.code==='23505'){const {data:race}=await supabase.from('customer_accounts').select('id,full_name,phone,password_hash').eq('phone',phone).maybeSingle();if(race&&await verifyPassword(password,race.password_hash))return race;}
 throw error;
}
export async function loginCustomer(phone,password){
 if(!supabase)throw unavailable();
 const {data:customer,error}=await supabase.from('customer_accounts').select('id,full_name,phone,password_hash').eq('phone',phone).maybeSingle();
 if(error)throw error;
 if(!customer||!(await verifyPassword(password,customer.password_hash))){const e=new Error('Mobile number ya password sahi nahi hai.');e.status=401;throw e;}
 return customer;
}
export async function issueCustomerSession(customerId){
 const token=createSessionToken(),expiresAt=new Date(Date.now()+30*24*60*60*1000).toISOString();
 const {error}=await supabase.from('customer_sessions').insert({customer_account_id:customerId,token_hash:hashSessionToken(token),expires_at:expiresAt});
 if(error)throw error;
 return {token,expiresAt};
}
export async function findCustomerSession(token){
 if(!supabase||!token)return null;
 const {data,error}=await supabase.from('customer_sessions').select('id,customer_account_id,expires_at,customer_accounts(id,full_name,phone)').eq('token_hash',hashSessionToken(token)).gt('expires_at',new Date().toISOString()).maybeSingle();
 if(error)throw error;
 return data;
}
export async function listCustomerBookings(customerId){
 const {data,error}=await supabase.from('bookings').select('reference,pickup,destination,ride_at,status,quoted_fare,passengers,trip_type,vehicles(vehicle_name,vehicle_class,registration_number),drivers(full_name)').eq('customer_account_id',customerId).order('created_at',{ascending:false}).limit(50);
 if(error)throw error;
 return data||[];
}
