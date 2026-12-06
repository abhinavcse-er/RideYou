import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { supabase } from '../../config/supabase.js';

const router = Router();
const uuid=z.string().uuid();
const registrationLimiter=rateLimit({windowMs:60*60*1000,limit:5,standardHeaders:'draft-7',legacyHeaders:false});
const ownerRegistration=z.object({
  fullName:z.string().trim().min(2).max(100),
  businessName:z.string().trim().min(2).max(100),
  email:z.string().trim().email().max(254),
  phone:z.string().regex(/^[6-9][0-9]{9}$/),
});
const vehicleInput = z.object({
  vehicleName: z.string().trim().min(2).max(100),
  vehicleClass: z.enum(['hatchback','sedan','suv','muv','van','luxury']),
  registrationNumber: z.string().trim().min(5).max(20).regex(/^[A-Za-z0-9 -]+$/),
  seats: z.coerce.number().int().min(4).max(12),
  driverId: z.string().uuid().optional().nullable(),
  baseFare: z.coerce.number().min(0).max(1000000).optional().nullable(),
  photoPath: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/i).optional().nullable(),
  photoPath2: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/i).optional().nullable(),
});
async function getOwner(profileId) {
 const {data:owner,error}=await supabase.from('owners').select('id,business_name,verification_status,profile_id').eq('profile_id',profileId).maybeSingle();
 if(error)throw error;
 if(!owner)return null;
 const {data:profile,error:profileError}=await supabase.from('profiles').select('full_name,phone').eq('id',profileId).maybeSingle();
 if(profileError)throw profileError;
 return {...owner,full_name:profile?.full_name||null,phone:profile?.phone||null};
}

// Owner registration is completed only after Supabase has verified the supplied email OTP.
// The mobile number is retained as the partner contact number; email is the verified identity.
router.post('/register',registrationLimiter,async(req,res,next)=>{
 try{
  if(!supabase)return res.status(503).json({error:'Authentication service is not configured.'});
  const parsed=ownerRegistration.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Name, business name, email aur 10-digit mobile number check karein.'});
  const header=String(req.headers.authorization||'');
  const token=header.startsWith('Bearer ')?header.slice(7):'';
  if(!token)return res.status(401).json({error:'Email OTP verify karna zaroori hai.'});
  const {data:userData,error:authError}=await supabase.auth.getUser(token);
  if(authError||!userData?.user)return res.status(401).json({error:'Verified email session invalid ya expire ho gaya.'});
  const verifiedEmail=String(userData.user.email||'').toLowerCase();
  if(verifiedEmail!==parsed.data.email.toLowerCase())return res.status(403).json({error:'Verified email aur registration email match nahi karte.'});
  const {data:profile,error:profileError}=await supabase.from('profiles').select('id,role').eq('id',userData.user.id).maybeSingle();
  if(profileError)throw profileError;
  if(profile&&profile.role!=='owner')return res.status(409).json({error:'Ye email kisi doosre RideYou account role se linked hai.'});
  if(!profile){
   const {error}=await supabase.from('profiles').insert({id:userData.user.id,full_name:parsed.data.fullName,phone:parsed.data.phone,role:'owner'});
   if(error?.code==='23505')return res.status(409).json({error:'Ye mobile number pehle se RideYou account se linked hai.'});
      if(error)throw error;
  }
  let owner=await getOwner(userData.user.id);
  if(!owner){
   const {data:created,error}=await supabase.from('owners').insert({profile_id:userData.user.id,business_name:parsed.data.businessName,verification_status:'pending'})
    .select('id,business_name,verification_status').single();
   if(error&&error.code!=='23505')throw error;
   owner=created||await getOwner(userData.user.id);
  }
  if(!owner)return res.status(500).json({error:'Owner profile create nahi ho paya. Dobara try karein.'});
  return res.status(201).json({ok:true,owner,message:'Owner account register ho gaya hai. Verification ke baad gaadi add kar sakte hain.'});
 }catch(error){return next(error);}
});

router.get('/me',requireAuth,requireRole('owner'),async(req,res,next)=>{
 try{const owner=await getOwner(req.user.id);if(!owner)return res.status(403).json({error:'Owner profile is not configured.'});return res.json({ok:true,owner});}
 catch(error){return next(error);}
});
router.get('/vehicles',requireAuth,requireRole('owner'),async(req,res,next)=>{
 try{
  const owner=await getOwner(req.user.id);if(!owner)return res.status(403).json({error:'Owner profile is not configured.'});
  const {data,error}=await supabase.from('vehicles').select('id,vehicle_name,vehicle_class,registration_number,seats,photo_path,photo_path_2,base_fare,status,created_at,driver_id').eq('owner_id',owner.id).order('created_at',{ascending:false});
  if(error)throw error;
  const vehicles=(data||[]).map(vehicle=>({...vehicle,photo_url:vehicle.photo_path?supabase.storage.from('vehicle-photos').getPublicUrl(vehicle.photo_path).data.publicUrl:null,photo_url_2:vehicle.photo_path_2?supabase.storage.from('vehicle-photos').getPublicUrl(vehicle.photo_path_2).data.publicUrl:null}));
  return res.json({ok:true,vehicles});
 }catch(error){return next(error);}
});
router.post('/vehicles',requireAuth,requireRole('owner'),async(req,res,next)=>{
 try{
  const parsed=vehicleInput.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Sirf four-wheeler details submit karein.',details:parsed.error.flatten().fieldErrors});
  const owner=await getOwner(req.user.id);
  if(!owner)return res.status(403).json({error:'Owner profile is not configured.'});
  if(owner.verification_status!=='verified')return res.status(403).json({error:'Vehicle add karne se pehle owner verification complete hona zaroori hai.'});
  const input=parsed.data;
  for(const photoPath of [input.photoPath,input.photoPath2].filter(Boolean)){
   const prefix=req.user.id+'/';
   if(!photoPath.startsWith(prefix))return res.status(403).json({error:'Photo path aapke owner account se match nahi karta.'});
   const fileName=photoPath.slice(prefix.length);
   const {data:files,error:storageError}=await supabase.storage.from('vehicle-photos').list(req.user.id,{limit:100,search:fileName});
   if(storageError)throw storageError;
   if(!(files||[]).some(file=>file.name===fileName))return res.status(400).json({error:'Vehicle photo upload nahi mili. Dobara photo chunein.'});
  }
  if(input.driverId){
   const {data:driver,error:driverError}=await supabase.from('drivers').select('id').eq('id',input.driverId).eq('owner_id',owner.id).eq('active',true).maybeSingle();
   if(driverError)throw driverError;if(!driver)return res.status(400).json({error:'Selected driver aapke account se linked nahi hai.'});
  }
  const {data,error}=await supabase.from('vehicles').insert({
   owner_id:owner.id,driver_id:input.driverId||null,vehicle_name:input.vehicleName,vehicle_class:input.vehicleClass,
   registration_number:input.registrationNumber.replace(/\s+/g,'').toUpperCase(),seats:input.seats,photo_path:input.photoPath||null,photo_path_2:input.photoPath2||null,base_fare:input.baseFare??null,status:'pending',
  }).select('id,vehicle_name,vehicle_class,registration_number,seats,photo_path,photo_path_2,base_fare,status,created_at').single();
  if(error){if(error.code==='23505')return res.status(409).json({error:'Ye registration number pehle se registered hai.'});throw error;}
  const vehicle={...data,photo_url:data.photo_path?supabase.storage.from('vehicle-photos').getPublicUrl(data.photo_path).data.publicUrl:null,photo_url_2:data.photo_path_2?supabase.storage.from('vehicle-photos').getPublicUrl(data.photo_path_2).data.publicUrl:null};
  return res.status(201).json({ok:true,vehicle,message:'Four-wheeler verification ke liye submit ho gayi hai.'});
 }catch(error){return next(error);}
});
router.patch('/vehicles/:id',requireAuth,requireRole('owner'),async(req,res,next)=>{
 try{
  if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid vehicle id.'});
  const parsed=vehicleInput.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Vehicle details are invalid.'});
  const owner=await getOwner(req.user.id);if(!owner||owner.verification_status!=='verified')return res.status(403).json({error:'Verified owner access required.'});
  const input=parsed.data;
  for(const photoPath of [input.photoPath,input.photoPath2].filter(Boolean)){const prefix=req.user.id+'/';if(!photoPath.startsWith(prefix))return res.status(403).json({error:'Photo path aapke owner account se match nahi karta.'});const fileName=photoPath.slice(prefix.length);const {data:files,error:storageError}=await supabase.storage.from('vehicle-photos').list(req.user.id,{limit:100,search:fileName});if(storageError)throw storageError;if(!(files||[]).some(file=>file.name===fileName))return res.status(400).json({error:'Vehicle photo upload nahi mili. Dobara photo chunein.'});}
  if(input.driverId){const {data:d,error:e}=await supabase.from('drivers').select('id').eq('id',input.driverId).eq('owner_id',owner.id).eq('active',true).eq('verification_status','verified').maybeSingle();if(e)throw e;if(!d)return res.status(400).json({error:'Select your own active verified driver.'});}
  const {data,error}=await supabase.from('vehicles').update({vehicle_name:input.vehicleName,vehicle_class:input.vehicleClass,registration_number:input.registrationNumber.replace(/\s+/g,'').toUpperCase(),seats:input.seats,driver_id:input.driverId||null,base_fare:input.baseFare??null,photo_path:input.photoPath||null,photo_path_2:input.photoPath2||null,status:'pending'}).eq('id',req.params.id).eq('owner_id',owner.id).select('id,status').maybeSingle();
  if(error?.code==='23505')return res.status(409).json({error:'Ye registration number pehle se registered hai.'});
  if(error)throw error;if(!data)return res.status(404).json({error:'Vehicle not found.'});
  return res.json({ok:true,vehicle:data,message:'Updated vehicle review ke liye submit ho gayi.'});
 }catch(error){return next(error);}
});
router.delete('/vehicles/:id',requireAuth,requireRole('owner'),async(req,res,next)=>{
 try{
  if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid vehicle id.'});
  const owner=await getOwner(req.user.id);if(!owner)return res.status(403).json({error:'Owner profile not found.'});
  const {data:active,error:bookingError}=await supabase.from('bookings').select('id').eq('vehicle_id',req.params.id).in('status',['assigned','started']).limit(1);
  if(bookingError)throw bookingError;if(active?.length)return res.status(409).json({error:'Active trip wali gaadi delete nahi ho sakti.'});
  const {data,error}=await supabase.from('vehicles').delete().eq('id',req.params.id).eq('owner_id',owner.id).select('id,photo_path,photo_path_2').maybeSingle();
  if(error)throw error;if(!data)return res.status(404).json({error:'Vehicle not found.'});
  const paths=[data.photo_path,data.photo_path_2].filter(Boolean);if(paths.length)await supabase.storage.from('vehicle-photos').remove(paths);
  return res.json({ok:true,deletedId:data.id});
 }catch(error){return next(error);}
});
export default router;
