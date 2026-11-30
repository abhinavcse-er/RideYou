import { z } from 'zod';
import { supabase } from '../../config/supabase.js';
import { registerCustomer,issueCustomerSession,loginCustomer,listCustomerBookings,getOrCreateCustomerByEmail } from './customer.service.js';

const loginSchema=z.object({phone:z.string().regex(/^[6-9]\d{9}$/),password:z.string().min(8).max(128)});
const registerSchema=z.object({
 name:z.string().trim().min(2).max(80),
 phone:z.string().regex(/^[6-9]\d{9}$/),
 password:z.string().min(8).max(128),
});
const emailSessionSchema=z.object({
 name:z.string().trim().min(2).max(80).optional(),
 phone:z.string().regex(/^[6-9]\d{9}$/).optional(),
});

export async function postCustomerRegister(req,res,next){
 const parsed=registerSchema.safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'Name, 10-digit mobile number aur minimum 8-character password check karein.'});
 try{
  const customer=await registerCustomer(parsed.data);
  const session=await issueCustomerSession(customer.id);
  return res.status(201).json({ok:true,token:session.token,expiresAt:session.expiresAt,customer:{name:customer.full_name,phone:customer.phone}});
 }catch(error){return next(error);}
}
export async function postCustomerLogin(req,res,next){
 const parsed=loginSchema.safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'Mobile number aur password check karein.'});
 try{const customer=await loginCustomer(parsed.data.phone,parsed.data.password);const session=await issueCustomerSession(customer.id);return res.json({ok:true,token:session.token,expiresAt:session.expiresAt,customer:{name:customer.full_name,phone:customer.phone}});}catch(error){return next(error);}
}
export async function postCustomerEmailSession(req,res,next){
 try{
  if(!supabase)return res.status(503).json({error:'Authentication service is not configured.'});
  const parsed=emailSessionSchema.safeParse(req.body||{});
  if(!parsed.success)return res.status(400).json({error:'Name aur valid 10-digit mobile number check karein.'});
  const header=String(req.headers.authorization||'');
  const accessToken=header.startsWith('Bearer ')?header.slice(7):'';
  if(!accessToken)return res.status(401).json({error:'Email OTP verify karna zaroori hai.'});
  const {data,error}=await supabase.auth.getUser(accessToken);
  if(error||!data?.user?.email)return res.status(401).json({error:'Verified email session invalid ya expire ho gaya.'});
  const email=String(data.user.email).trim().toLowerCase();
  const customer=await getOrCreateCustomerByEmail({email,authUserId:data.user.id,...parsed.data});
  const session=await issueCustomerSession(customer.id);
  return res.json({ok:true,token:session.token,expiresAt:session.expiresAt,customer:{name:customer.full_name,phone:customer.phone,email:customer.email}});
 }catch(error){return next(error);}
}
export async function getCustomerBookings(req,res,next){
 try{const bookings=await listCustomerBookings(req.customer.id);return res.json({ok:true,bookings,customer:{name:req.customer.full_name,phone:req.customer.phone}});}catch(error){return next(error);}
}
