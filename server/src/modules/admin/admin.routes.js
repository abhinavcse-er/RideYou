import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { adminLoginLimiter, loginAdmin, requireAdminSession } from './admin.auth.js';
import { supabase } from '../../config/supabase.js';
import { isFourWheelerClass } from './admin.policy.js';

const router = Router();
router.post('/login', adminLoginLimiter, loginAdmin);
router.use(rateLimit({windowMs:15*60*1000,limit:120,standardHeaders:'draft-7',legacyHeaders:false}));
router.use(requireAdminSession);

const uuid=z.string().uuid();
const quoteSchema=z.object({fare:z.coerce.number().finite().min(0).max(1000000)});
const assignSchema=z.object({vehicleId:uuid,driverId:uuid,rideEndAt:z.string().datetime()});
const statusSchema=z.object({status:z.enum(['started','completed','cancelled']),note:z.string().trim().max(300).optional().default('')});

router.get('/me',(req,res)=>res.json({ok:true,admin:req.admin}));

router.get('/dashboard',async(req,res,next)=>{
  try{
    const [bookings,owners,drivers,vehicles]=await Promise.all([
      supabase.from('bookings').select('id,reference,customer_name,customer_phone,pickup,destination,pickup_lat,pickup_lon,destination_lat,destination_lon,ride_at,ride_end_at,passengers,trip_type,status,quoted_fare,vehicle_id,driver_id,created_at').order('created_at',{ascending:false}).limit(100),
      supabase.from('owners').select('id,business_name,verification_status,profile_id,created_at,profiles(full_name,phone)').order('created_at',{ascending:false}).limit(100),
      supabase.from('drivers').select('id,profile_id,email,full_name,phone,verification_status,active,owner_id,admin_id,assigned_admin:admins(display_name)').order('created_at',{ascending:false}).limit(100),
      supabase.from('vehicles').select('id,vehicle_name,registration_number,seats,vehicle_class,status,base_fare,owner_id,driver_id').order('created_at',{ascending:false}).limit(100),
    ]);
    for(const result of [bookings,owners,drivers,vehicles])if(result.error)throw result.error;
    const rows=bookings.data||[];
    return res.json({ok:true,admin:req.admin,stats:{
      totalBookings:rows.length,newRequests:rows.filter(x=>x.status==='requested').length,
      awaitingAcceptance:rows.filter(x=>x.status==='quoted').length,
      activeTrips:rows.filter(x=>['assigned','started'].includes(x.status)).length,
      pendingOwners:(owners.data||[]).filter(x=>x.verification_status==='pending').length,
      pendingVehicles:(vehicles.data||[]).filter(x=>x.status==='pending').length,
    },bookings:rows,owners:owners.data||[],drivers:drivers.data||[],vehicles:vehicles.data||[]});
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
    if(error?.code==='P0001')return res.status(409).json({error:'Customer acceptance, four-wheeler availability, capacity or driver verification check failed.'});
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

router.patch('/owners/:id/verification',async(req,res,next)=>{
  try{
    if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid owner id.'});
    const parsed=z.object({status:z.enum(['verified','rejected','suspended'])}).safeParse(req.body);
    if(!parsed.success)return res.status(400).json({error:'Invalid verification status.'});
    const {data,error}=await supabase.from('owners').update({verification_status:parsed.data.status})
      .eq('id',req.params.id).select('id,verification_status').maybeSingle();
    if(error)throw error;if(!data)return res.status(404).json({error:'Owner not found.'});
    return res.json({ok:true,owner:data});
  }catch(error){return next(error);}
});

router.patch('/vehicles/:id/approval',async(req,res,next)=>{
  try{
    if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid vehicle id.'});
    const parsed=z.object({status:z.enum(['active','inactive','rejected','maintenance']),vehicleClass:z.string().refine(isFourWheelerClass).optional()}).safeParse(req.body);
    if(!parsed.success||(parsed.data.status==='active'&&!parsed.data.vehicleClass))return res.status(400).json({error:'Active vehicles require an approved four-wheeler class.'});
    const {data,error}=await supabase.from('vehicles').update({status:parsed.data.status,vehicle_class:parsed.data.vehicleClass??null})
      .eq('id',req.params.id).select('id,status,vehicle_class').maybeSingle();
    if(error)throw error;if(!data)return res.status(404).json({error:'Vehicle not found.'});
    return res.json({ok:true,vehicle:data});
  }catch(error){return next(error);}
});

router.post('/drivers',async(req,res,next)=>{
  try{
    const parsed=z.object({
      ownerId:uuid,
      fullName:z.string().trim().min(2).max(100),
      phone:z.string().regex(/^[6-9][0-9]{9}$/),
      email:z.string().trim().email().max(254),
    }).safeParse(req.body);
    if(!parsed.success)return res.status(400).json({error:'Owner, driver name, valid mobile number aur login email required hai.'});

    const input={...parsed.data,email:parsed.data.email.toLowerCase()};
    const {data:owner,error:ownerError}=await supabase.from('owners')
      .select('id,verification_status').eq('id',input.ownerId).maybeSingle();
    if(ownerError)throw ownerError;
    if(!owner||owner.verification_status!=='verified')return res.status(400).json({error:'Driver ko verified vehicle owner se link karna zaroori hai.'});

    const {data:existingDriver,error:lookupError}=await supabase.from('drivers')
      .select('id').eq('phone',input.phone).maybeSingle();
    if(lookupError)throw lookupError;
    if(existingDriver)return res.status(409).json({error:'Is mobile number ka Driver record pehle se hai.'});

    // Create a confirmed Auth identity without sending an invite/confirmation
    // email. The Driver uses the existing email OTP login flow when signing in.
    const {data:authResult,error:authError}=await supabase.auth.admin.createUser({
      email:input.email,
      email_confirm:true,
      user_metadata:{full_name:input.fullName,phone:input.phone},
    });
    if(authError){
      if(/already|registered|exists/i.test(authError.message||'')){
        return res.status(409).json({error:'Ye email pehle se kisi Supabase account mein hai. Driver ke liye alag email enter karein.'});
      }
      throw authError;
    }
    const authUser=authResult?.user;
    if(!authUser?.id)throw new Error('Supabase Auth ne Driver account ID return nahi ki.');

    try{
      const {error:profileError}=await supabase.from('profiles').insert({
        id:authUser.id,
        full_name:input.fullName,
        phone:input.phone,
        role:'driver',
      });
      if(profileError)throw profileError;

      const {data:driver,error:driverError}=await supabase.from('drivers').insert({
        profile_id:authUser.id,
        email:input.email,
        owner_id:input.ownerId,
        admin_id:req.admin.id,
        full_name:input.fullName,
        phone:input.phone,
        verification_status:'verified',
        active:true,
      }).select('id,profile_id,email,owner_id,admin_id,full_name,phone,verification_status,active').single();
      if(driverError)throw driverError;

      return res.status(201).json({ok:true,driver,login:{email:input.email,method:'supabase_email_otp'}});
    }catch(error){
      // Keep Auth, profile and operational Driver rows in sync on failure.
      const {error:cleanupError}=await supabase.auth.admin.deleteUser(authUser.id);
      if(cleanupError)error.cleanupError=cleanupError.message;
      if(error.code==='23505')return res.status(409).json({error:'Is email ya mobile number se linked Driver account pehle se hai.'});
      throw error;
    }
  }catch(error){return next(error);}
});


router.patch('/drivers/:id/claim',async(req,res,next)=>{
  try{
    if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid driver id.'});
    const {data,error}=await supabase.from('drivers').update({admin_id:req.admin.id})
      .eq('id',req.params.id).is('admin_id',null)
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
  if(input.driverId){
   const {data:d,error:e}=await supabase.from('drivers').select('id,owner_id,active,verification_status').eq('id',input.driverId).maybeSingle();
   if(e)throw e;if(!d||!d.active||d.verification_status!=='verified')return res.status(400).json({error:'Choose an active verified driver.'});
   const {data:v,error:ve}=await supabase.from('vehicles').select('owner_id').eq('id',req.params.id).maybeSingle();
   if(ve)throw ve;if(!v||v.owner_id!==d.owner_id)return res.status(400).json({error:'Driver and vehicle must belong to the same owner.'});
  }
  const patch={vehicle_name:input.vehicleName,vehicle_class:input.vehicleClass,registration_number:input.registrationNumber.replace(/\\s+/g,'').toUpperCase(),seats:input.seats,base_fare:input.baseFare??null,driver_id:input.driverId??null};
  if(input.photoPath!==undefined)patch.photo_path=input.photoPath;
  if(input.photoPath2!==undefined)patch.photo_path_2=input.photoPath2;
  const {data,error}=await supabase.from('vehicles').update(patch).eq('id',req.params.id).select('*').maybeSingle();
  if(error?.code==='23505')return res.status(409).json({error:'Registration number already exists.'});
  if(error)throw error;if(!data)return res.status(404).json({error:'Vehicle not found.'});
  return res.json({ok:true,vehicle:data});
 }catch(error){return next(error);}
});
router.delete('/vehicles/:id',async(req,res,next)=>{
 try{
  if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid vehicle id.'});
  const {data,error}=await supabase.from('vehicles').delete().eq('id',req.params.id).select('id,photo_path,photo_path_2').maybeSingle();
  if(error)throw error;if(!data)return res.status(404).json({error:'Vehicle not found.'});
  const paths=[data.photo_path,data.photo_path_2].filter(Boolean);
  if(paths.length){const {error:storageError}=await supabase.storage.from('vehicle-photos').remove(paths);if(storageError)req.log?.warn?.({storageError},'Vehicle photo cleanup failed');}
  return res.json({ok:true,deletedId:data.id});
 }catch(error){return next(error);}
});
router.patch('/drivers/:id',async(req,res,next)=>{
 try{
  if(!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'Invalid driver id.'});
  const parsed=z.object({ownerId:uuid,fullName:z.string().trim().min(2).max(100),phone:z.string().regex(/^[6-9][0-9]{9}$/),active:z.boolean()}).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Driver details are invalid.'});
  const {data:owner,error:ownerError}=await supabase.from('owners').select('id,verification_status').eq('id',parsed.data.ownerId).maybeSingle();
  if(ownerError)throw ownerError;if(!owner||owner.verification_status!=='verified')return res.status(400).json({error:'Driver must belong to a verified owner.'});
  const {data,error}=await supabase.from('drivers').update({owner_id:parsed.data.ownerId,full_name:parsed.data.fullName,phone:parsed.data.phone,active:parsed.data.active,admin_id:req.admin.id}).eq('id',req.params.id).select('id,owner_id,admin_id,full_name,phone,verification_status,active').maybeSingle();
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
  const {data,error}=await supabase.from('drivers').delete().eq('id',req.params.id).select('id').maybeSingle();
  if(error)throw error;if(!data)return res.status(404).json({error:'Driver not found.'});
  return res.json({ok:true,deletedId:data.id});
 }catch(error){return next(error);}
});
 
export default router;
