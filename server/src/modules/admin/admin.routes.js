import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { adminLoginLimiter, loginAdmin, requireAdminSession } from './admin.auth.js';
import { supabase } from '../../config/supabase.js';
import { isFourWheelerClass } from './admin.policy.js';
import { generateAccessKey, hashAccessKey } from '../auth/access-key.js';

const router = Router();
router.post('/login', adminLoginLimiter, loginAdmin);
router.use(rateLimit({windowMs:15*60*1000,limit:120,standardHeaders:'draft-7',legacyHeaders:false}));
router.use(requireAdminSession);

const uuid=z.string().uuid();
const quoteSchema=z.object({fare:z.coerce.number().finite().min(0).max(1000000)});
const assignSchema=z.object({vehicleId:uuid,driverId:uuid,rideEndAt:z.string().datetime()});
const statusSchema=z.object({status:z.enum(['cancelled']),note:z.string().trim().max(300).optional().default('')});

router.get('/me',(req,res)=>res.json({ok:true,admin:req.admin}));

router.get('/dashboard',async(req,res,next)=>{
  try{
    const [bookings,drivers,vehicles,customers]=await Promise.all([
      supabase.from('bookings').select('id,reference,customer_name,customer_phone,pickup,destination,pickup_lat,pickup_lon,destination_lat,destination_lon,ride_at,ride_end_at,passengers,trip_type,status,quoted_fare,vehicle_id,driver_id,created_at').eq('admin_id',req.admin.id).order('created_at',{ascending:false}).limit(100),
      supabase.from('drivers').select('id,profile_id,full_name,phone,verification_status,active,owner_id,admin_id,assigned_admin:admins(display_name)').is('owner_id',null).or('admin_id.is.null,admin_id.eq.'+req.admin.id).order('created_at',{ascending:false}).limit(1000),
      supabase.from('vehicles').select('id,vehicle_name,registration_number,seats,vehicle_class,status,base_fare,photo_path,admin_id,driver_id').eq('admin_id',req.admin.id).is('owner_id',null).order('created_at',{ascending:false}).limit(100),
      supabase.from('customer_accounts').select('id,full_name,phone,created_at').order('created_at',{ascending:false}).limit(1000),
    ]);
    for(const result of [bookings,drivers,vehicles,customers])if(result.error)throw result.error;
    const rows=bookings.data||[];
    const bookingIds=rows.filter(row=>row.status==='started').map(row=>row.id);
    let pendingOtpIds=new Set();
    if(bookingIds.length){
      const {data:pendingOtps,error:otpError}=await supabase.from('booking_trip_otps')
        .select('booking_id').in('booking_id',bookingIds).eq('stage','admin_completion')
        .is('used_at',null).gt('expires_at',new Date().toISOString());
      if(otpError)throw otpError;
      pendingOtpIds=new Set((pendingOtps||[]).map(row=>row.booking_id));
    }
    const vehicleRows=(vehicles.data||[]).map(vehicle=>({
      ...vehicle,
      photo_url:vehicle.photo_path
        ?supabase.storage.from('vehicle-photos').getPublicUrl(vehicle.photo_path).data.publicUrl
        :null,
    }));
    return res.json({ok:true,admin:req.admin,stats:{
      totalBookings:rows.length,newRequests:rows.filter(x=>x.status==='requested').length,
      awaitingAcceptance:rows.filter(x=>x.status==='quoted').length,
      activeTrips:rows.filter(x=>['assigned','started'].includes(x.status)).length,
      pendingVehicles:(vehicles.data||[]).filter(x=>x.status==='pending').length,
    },bookings:rows.map(row=>({...row,adminOtpPending:pendingOtpIds.has(row.id)})),drivers:drivers.data||[],vehicles:vehicleRows,customers:customers.data||[]});
  }catch(error){return next(error);}
});


router.post('/customers/:id/reset-key',async(req,res,next)=>{
  try{
    if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid customer id.'});
    const accessKey=generateAccessKey();
    const {error:revokeError}=await supabase.from('customer_sessions').delete().eq('customer_account_id',req.params.id);
    if(revokeError)throw revokeError;
    const {data,error}=await supabase.from('customer_accounts')
      .update({access_key_hash:hashAccessKey(accessKey),password_hash:null})
      .eq('id',req.params.id).select('id,full_name,phone').maybeSingle();
    if(error)throw error;
    if(!data)return res.status(404).json({error:'Customer account nahi mila.'});
    return res.json({ok:true,customer:data,accessKey});
  }catch(error){return next(error);}
});

router.post('/drivers/:id/reset-key',async(req,res,next)=>{
  try{
    if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid driver id.'});
    const accessKey=generateAccessKey();
    const {error:revokeError}=await supabase.from('driver_sessions').delete().eq('driver_id',req.params.id);
    if(revokeError)throw revokeError;
    const {data,error}=await supabase.from('drivers')
      .update({access_key_hash:hashAccessKey(accessKey)})
      .eq('id',req.params.id).select('id,full_name,phone,active,verification_status').maybeSingle();
    if(error)throw error;
    if(!data)return res.status(404).json({error:'Driver account nahi mila.'});
    return res.json({ok:true,driver:data,accessKey});
  }catch(error){return next(error);}
});

router.patch('/bookings/:id/quote',async(req,res,next)=>{
  try{
    if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid booking id.'});
    const parsed=quoteSchema.safeParse(req.body);
    if(!parsed.success)return res.status(400).json({error:'Valid fare amount required.'});
    const {data,error}=await supabase.rpc('admin_quote_booking',{
      p_booking_id:req.params.id,p_fare:parsed.data.fare,p_admin_id:req.admin.id,p_actor_profile_id:null,p_actor_admin_id:req.admin.id,
    });
    if(error?.code==='P0001')return res.status(409).json({error:'Only a new request can receive a fare quote.'});
    if(error)throw error;
    return res.json({ok:true,booking:data});
  }catch(error){return next(error);}
});

router.patch('/bookings/:id/assign',async(req,res,next)=>{
  try{
    if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid booking id.'});
    const parsed=assignSchema.safeParse(req.body);
    if(!parsed.success)return res.status(400).json({error:'Vehicle, driver and expected trip end are required.'});
    const {data,error}=await supabase.rpc('admin_assign_booking',{
      p_booking_id:req.params.id,p_vehicle_id:parsed.data.vehicleId,p_driver_id:parsed.data.driverId,
      p_ride_end_at:parsed.data.rideEndAt,p_admin_id:req.admin.id,p_actor_profile_id:null,p_actor_admin_id:req.admin.id,
    });
    if(error?.code==='23P01')return res.status(409).json({error:'Vehicle or driver already has an overlapping trip.'});
    if(error?.code==='P0001'){
      const messages={BOOKING_NOT_ACCEPTED:'Booking accepted status mein nahi hai. Admin dashboard refresh karein.',INVALID_TRIP_END:'Trip end time pickup time ke baad hona chahiye.',ADMIN_VEHICLE_NOT_AVAILABLE_OR_CAPACITY_LOW:'Selected gaadi active nahi hai, aapke Admin account ki nahi hai, ya passenger seats kam hain.',ADMIN_DRIVER_NOT_VERIFIED_OR_NOT_ASSIGNED_TO_ADMIN:'Selected driver verified/active nahi hai ya is Admin account se assigned nahi hai.',ADMIN_NOT_ACTIVE:'Admin account active nahi hai.'};
      return res.status(409).json({error:messages[error.message]||'Assignment database validation fail hui: '+String(error.message||'unknown').slice(0,120)});
    }
    if(error)throw error;
    return res.json({ok:true,booking:data});
  }catch(error){return next(error);}
});

router.patch('/bookings/:id/status',async(req,res,next)=>{
  try{
    if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid booking id.'});
    const parsed=statusSchema.safeParse(req.body);
    if(!parsed.success)return res.status(400).json({error:'Invalid trip status.'});
    const {data,error}=await supabase.rpc('admin_set_trip_status',{
      p_booking_id:req.params.id,p_status:parsed.data.status,p_note:parsed.data.note,
      p_admin_id:req.admin.id,p_actor_profile_id:null,p_actor_admin_id:req.admin.id,
    });
    if(error?.code==='P0001')return res.status(409).json({error:'This trip status transition is not allowed.'});
    if(error)throw error;
    return res.json({ok:true,booking:data});
  }catch(error){return next(error);}
});



router.post('/bookings/:id/verify-completion',async(req,res,next)=>{
  try{
    if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid booking id.'});
    const parsed=z.object({code:z.string().regex(/^\d{4}$/)}).safeParse(req.body);
    if(!parsed.success)return res.status(400).json({error:'4-digit Admin OTP enter karein.'});
    const {data:booking,error:bookingError}=await supabase.from('bookings')
      .select('id,status,admin_id').eq('id',req.params.id).eq('admin_id',req.admin.id).maybeSingle();
    if(bookingError)throw bookingError;
    if(!booking)return res.status(404).json({error:'Booking nahi mili ya aapke Admin account ki nahi hai.'});
    if(booking.status!=='started')return res.status(409).json({error:'Trip Admin verification ke liye ready nahi hai.'});
    const {data:consumed,error:otpError}=await supabase.rpc('consume_booking_trip_otp',{
      p_booking_id:booking.id,p_stage:'admin_completion',p_code:parsed.data.code,
    });
    if(otpError)throw otpError;
    if(!consumed)return res.status(400).json({error:'Admin OTP galat, expire ya already use ho chuka hai.'});
    const {data,error}=await supabase.rpc('admin_set_trip_status',{
      p_booking_id:booking.id,p_status:'completed',p_note:'Driver and customer OTP verified; Admin final OTP confirmed.',
      p_admin_id:req.admin.id,p_actor_profile_id:null,p_actor_admin_id:req.admin.id,
    });
    if(error?.code==='P0001')return res.status(409).json({error:'Trip completion status transition allowed nahi hai.'});
    if(error)throw error;
    return res.json({ok:true,booking:data,message:'Admin verification successful. Trip completed.'});
  }catch(error){return next(error);}
});

router.delete('/bookings/:id',async(req,res,next)=>{
  try{
    if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid booking id.'});
    // Admin may remove any booking, including assigned or ongoing trips.
    // Booking-linked OTPs and event history are removed by their ON DELETE CASCADE
    // foreign keys; the admin_id predicate keeps deletion scoped to this Admin.
    const {data,error}=await supabase.from('bookings').delete()
      .eq('id',req.params.id).eq('admin_id',req.admin.id).select('id').maybeSingle();
    if(error)throw error;
    if(!data)return res.status(404).json({error:'Booking nahi mili ya aapke Admin account ki nahi hai.'});
    return res.json({ok:true,deletedId:data.id});
  }catch(error){return next(error);}
});

router.post('/vehicles/photo-upload-url',async(req,res,next)=>{
 try{
  if(!supabase)return res.status(503).json({error:'Vehicle photo storage abhi configured nahi hai.'});
  const path=req.admin.id+'/'+randomUUID()+'.webp';
  const {data,error}=await supabase.storage.from('vehicle-photos').createSignedUploadUrl(path);
  if(error)throw error;
  return res.json({ok:true,path:data.path,token:data.token});
 }catch(error){return next(error);}
});

router.post('/vehicles',async(req,res,next)=>{
 try{
  const parsed=z.object({
   vehicleName:z.string().trim().min(2).max(100),
   vehicleClass:z.enum(['hatchback','sedan','suv','muv','van','luxury']),
   registrationNumber:z.string().trim().min(5).max(20).regex(/^[A-Za-z0-9 -]+$/),
   seats:z.coerce.number().int().min(4).max(12),
   baseFare:z.coerce.number().min(0).max(1000000).nullable().optional(),
   photoPath:z.string().refine(value=>{const parts=value.split('/');return parts.length===2&&uuid.safeParse(parts[0]).success&&/\.webp$/i.test(parts[1])&&uuid.safeParse(parts[1].replace(/\.webp$/i,'')).success;}).nullable().optional(),
  }).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Vehicle details check karein. Sirf four-wheelers allowed hain.'});
  const input=parsed.data;
  if(input.photoPath){
   if(!input.photoPath.startsWith(req.admin.id+'/'))return res.status(403).json({error:'Vehicle photo path admin account se match nahi karta.'});
   const fileName=input.photoPath.slice(req.admin.id.length+1);
   const {data:files,error:storageError}=await supabase.storage.from('vehicle-photos').list(req.admin.id,{limit:100,search:fileName});
   if(storageError)throw storageError;
   if(!(files||[]).some(file=>file.name===fileName))return res.status(400).json({error:'Vehicle photo upload nahi mili. Photo dobara chunein.'});
  }
  const {data:vehicle,error}=await supabase.from('vehicles').insert({
   owner_id:null,
   admin_id:req.admin.id,
   driver_id:null,
   vehicle_name:input.vehicleName,
   vehicle_class:input.vehicleClass,
   registration_number:input.registrationNumber.replace(/\s+/g,'').toUpperCase(),
   seats:input.seats,
   base_fare:input.baseFare??null,
   photo_path:input.photoPath||null,
   status:'active',
  }).select('id,vehicle_name,vehicle_class,registration_number,seats,base_fare,photo_path,status,owner_id,admin_id,driver_id').single();
  if(error?.code==='23505')return res.status(409).json({error:'Ye vehicle number pehle se registered hai.'});
  if(error)throw error;
  const result={...vehicle,photo_url:vehicle.photo_path?supabase.storage.from('vehicle-photos').getPublicUrl(vehicle.photo_path).data.publicUrl:null};
  return res.status(201).json({ok:true,vehicle:result});
 }catch(error){return next(error);}
});

router.delete('/vehicles/photo',async(req,res,next)=>{
 try{
  const parsed=z.object({photoPath:z.string().refine(value=>{const parts=value.split('/');return parts.length===2&&uuid.safeParse(parts[0]).success&&/\.webp$/i.test(parts[1])&&uuid.safeParse(parts[1].replace(/\.webp$/i,'')).success;})}).safeParse(req.body);
  if(!parsed.success||!parsed.data.photoPath.startsWith(req.admin.id+'/'))return res.status(400).json({error:'Invalid vehicle photo path.'});
  const {error}=await supabase.storage.from('vehicle-photos').remove([parsed.data.photoPath]);
  if(error)throw error;
  return res.json({ok:true});
 }catch(error){return next(error);}
});

router.patch('/vehicles/:id/approval',async(req,res,next)=>{
  try{
    if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid vehicle id.'});
    const parsed=z.object({status:z.enum(['active','inactive','rejected','maintenance']),vehicleClass:z.string().refine(isFourWheelerClass).optional()}).safeParse(req.body);
    if(!parsed.success||(parsed.data.status==='active'&&!parsed.data.vehicleClass))return res.status(400).json({error:'Active vehicles require an approved four-wheeler class.'});
    const {data,error}=await supabase.from('vehicles').update({status:parsed.data.status,vehicle_class:parsed.data.vehicleClass??null})
      .eq('id',req.params.id).eq('admin_id',req.admin.id).is('owner_id',null).select('id,status,vehicle_class').maybeSingle();
    if(error)throw error;if(!data)return res.status(404).json({error:'Vehicle not found.'});
    return res.json({ok:true,vehicle:data});
  }catch(error){return next(error);}
});

router.post('/drivers',async(req,res,next)=>{
  try{
    const parsed=z.object({
      fullName:z.string().trim().min(2).max(100),
      phone:z.string().regex(/^[6-9][0-9]{9}$/),
    }).safeParse(req.body);
    if(!parsed.success)return res.status(400).json({error:'Driver ka naam aur valid 10-digit mobile number enter karein.'});
    const input=parsed.data;
    const {data:existing,error:lookupError}=await supabase.from('drivers').select('id').eq('phone',input.phone).maybeSingle();
    if(lookupError)throw lookupError;
    if(existing)return res.status(409).json({error:'Is mobile number ka Driver record pehle se hai.'});
    const accessKey=generateAccessKey();
    const {data:driver,error}=await supabase.from('drivers').insert({
      profile_id:null,access_key_hash:hashAccessKey(accessKey),owner_id:null,admin_id:req.admin.id,
      full_name:input.fullName,phone:input.phone,verification_status:'verified',active:true,
    }).select('id,profile_id,owner_id,admin_id,full_name,phone,verification_status,active').single();
    if(error?.code==='23505')return res.status(409).json({error:'Is mobile number ka Driver record pehle se registered hai.'});
    if(error)throw error;
    return res.status(201).json({ok:true,driver,accessKey});
  }catch(error){return next(error);}
});


router.patch('/drivers/:id/claim',async(req,res,next)=>{
  try{
    if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid driver id.'});
    const {data,error}=await supabase.from('drivers').update({admin_id:req.admin.id})
      .eq('id',req.params.id).is('admin_id',null).is('owner_id',null)
      .select('id,full_name,admin_id').maybeSingle();
    if(error)throw error;
    if(!data){
      const {data:existing,error:lookupError}=await supabase.from('drivers').select('id,admin_id').eq('id',req.params.id).maybeSingle();
      if(lookupError)throw lookupError;
      if(!existing)return res.status(404).json({error:'Driver not found.'});
      if(existing.admin_id===req.admin.id)return res.json({ok:true,driver:existing});
      return res.status(409).json({error:'Ye driver pehle se doosre Admin ko assigned hai.'});
    }
    return res.json({ok:true,driver:data});
  }catch(error){return next(error);}
});

 
// Admin full CRUD for fleet and driver records. All mutations require the
// existing signed Admin session middleware above.
router.patch('/vehicles/:id',async(req,res,next)=>{
 try{
  if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid vehicle id.'});
  const parsed=z.object({
   vehicleName:z.string().trim().min(2).max(100),vehicleClass:z.enum(['hatchback','sedan','suv','muv','van','luxury']),
   registrationNumber:z.string().trim().min(5).max(20).regex(/^[A-Za-z0-9 -]+$/),
   seats:z.coerce.number().int().min(4).max(12),baseFare:z.coerce.number().min(0).max(1000000).nullable().optional(),
   driverId:uuid.nullable().optional(),photoPath:z.string().nullable().optional(),photoPath2:z.string().nullable().optional(),
  }).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Vehicle details are invalid.'});
  const input=parsed.data;
  const {data:vehicleRecord,error:vehicleLookupError}=await supabase.from('vehicles').select('id').eq('id',req.params.id).eq('admin_id',req.admin.id).is('owner_id',null).maybeSingle();
  if(vehicleLookupError)throw vehicleLookupError;
  if(!vehicleRecord)return res.status(404).json({error:'Admin fleet vehicle not found.'});
  if(input.driverId){
   const {data:d,error:e}=await supabase.from('drivers')
    .select('id,active,verification_status,admin_id,owner_id').eq('id',input.driverId).eq('admin_id',req.admin.id).is('owner_id',null).maybeSingle();
   if(e)throw e;
   if(!d||!d.active||d.verification_status!=='verified')return res.status(400).json({error:'Driver isi Admin ka active aur verified driver hona chahiye.'});
  }
  const patch={vehicle_name:input.vehicleName,vehicle_class:input.vehicleClass,registration_number:input.registrationNumber.replace(/\s+/g,'').toUpperCase(),seats:input.seats,base_fare:input.baseFare??null,driver_id:input.driverId??null};
  if(input.photoPath!==undefined)patch.photo_path=input.photoPath;
  if(input.photoPath2!==undefined)patch.photo_path_2=input.photoPath2;
  const {data,error}=await supabase.from('vehicles').update(patch).eq('id',req.params.id).eq('admin_id',req.admin.id).is('owner_id',null).select('*').maybeSingle();
  if(error?.code==='23505')return res.status(409).json({error:'Registration number already exists.'});
  if(error)throw error;if(!data)return res.status(404).json({error:'Vehicle not found.'});
  return res.json({ok:true,vehicle:data});
 }catch(error){return next(error);}
});
router.delete('/vehicles/:id',async(req,res,next)=>{
 try{
  if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid vehicle id.'});
  const {data,error}=await supabase.from('vehicles').delete().eq('id',req.params.id).eq('admin_id',req.admin.id).is('owner_id',null).select('id,photo_path,photo_path_2').maybeSingle();
  if(error)throw error;if(!data)return res.status(404).json({error:'Vehicle not found.'});
  const paths=[data.photo_path,data.photo_path_2].filter(Boolean);
  if(paths.length){const {error:storageError}=await supabase.storage.from('vehicle-photos').remove(paths);if(storageError)req.log?.warn?.({storageError},'Vehicle photo cleanup failed');}
  return res.json({ok:true,deletedId:data.id});
 }catch(error){return next(error);}
});
router.patch('/drivers/:id',async(req,res,next)=>{
 try{
  if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid driver id.'});
  const parsed=z.object({
   fullName:z.string().trim().min(2).max(100),
   phone:z.string().regex(/^[6-9][0-9]{9}$/),
   active:z.boolean(),
  }).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Driver details are invalid.'});
  const {data:existing,error:existingError}=await supabase.from('drivers').select('id,profile_id').eq('id',req.params.id).eq('admin_id',req.admin.id).is('owner_id',null).maybeSingle();
  if(existingError)throw existingError;
  if(!existing)return res.status(404).json({error:'Driver not found.'});
  if(existing.profile_id){
   const {error:profileError}=await supabase.from('profiles').update({full_name:parsed.data.fullName,phone:parsed.data.phone}).eq('id',existing.profile_id);
   if(profileError)throw profileError;
  }
  const patch={full_name:parsed.data.fullName,phone:parsed.data.phone,active:parsed.data.active,admin_id:req.admin.id,owner_id:null};
  const {data,error}=await supabase.from('drivers').update(patch).eq('id',req.params.id).eq('admin_id',req.admin.id).is('owner_id',null).select('id,profile_id,email,owner_id,admin_id,full_name,phone,verification_status,active').maybeSingle();
  if(error?.code==='23505')return res.status(409).json({error:'Driver already exists.'});
  if(error)throw error;if(!data)return res.status(404).json({error:'Driver not found.'});
  return res.json({ok:true,driver:data});
 }catch(error){return next(error);}
});
router.delete('/drivers/:id',async(req,res,next)=>{
 try{
  if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid driver id.'});
  const {data:assigned,error:bookingError}=await supabase.from('bookings').select('id').eq('driver_id',req.params.id).in('status',['assigned','started']).limit(1);
  if(bookingError)throw bookingError;if(assigned?.length)return res.status(409).json({error:'Driver has an active trip and cannot be deleted.'});
  const {data,error}=await supabase.from('drivers').delete().eq('id',req.params.id).eq('admin_id',req.admin.id).is('owner_id',null).select('id').maybeSingle();
  if(error)throw error;if(!data)return res.status(404).json({error:'Driver not found.'});
  return res.json({ok:true,deletedId:data.id});
 }catch(error){return next(error);}
});
 
export default router;
