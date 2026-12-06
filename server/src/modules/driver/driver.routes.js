import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { supabase } from '../../config/supabase.js';
import { isVerifiedActiveDriver } from './driver.policy.js';

const router = Router();
router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false }));
router.use(requireAuth, requireRole('driver'));

router.use(async (req, res, next) => {
  try {
    const { data, error } = await supabase.from('drivers')
      .select('id,profile_id,full_name,phone,owner_id,verification_status,active')
      .eq('profile_id', req.user.id).maybeSingle();
    if (error) throw error;
    if (!isVerifiedActiveDriver(data)) return res.status(403).json({ error: 'Driver account active aur verified nahi hai.' });
    req.driver = data;
    return next();
  } catch (error) { return next(error); }
});

router.get('/me', (req, res) => res.json({
  ok: true,
  driver: { id: req.driver.id, fullName: req.driver.full_name, phone: req.driver.phone },
}));

router.get('/bookings', async (req, res, next) => {
  try {
    const { data, error } = await supabase.from('bookings')
      .select('id,reference,pickup,destination,pickup_lat,pickup_lon,destination_lat,destination_lon,ride_at,ride_end_at,passengers,trip_type,status,vehicles(vehicle_name,vehicle_class,registration_number)')
      .eq('driver_id', req.driver.id)
      .in('status', ['assigned', 'started'])
      .order('ride_at', { ascending: true }).limit(50);
    if (error) throw error;
    return res.json({ ok: true, bookings: data || [] });
  } catch (error) { return next(error); }
});

router.patch('/bookings/:id/status', async (req, res, next) => {
  try {
    if (!z.string().uuid().safeParse(req.params.id).success) return res.status(400).json({ error: 'Invalid booking id.' });
    const parsed = z.object({ status: z.enum(['started', 'completed']) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Driver sirf trip start ya complete kar sakta hai.' });
    const { data, error } = await supabase.rpc('driver_set_trip_status', {
      p_booking_id: req.params.id,
      p_status: parsed.data.status,
      p_driver_id: req.driver.id,
      p_actor_profile_id: req.user.id,
    });
    if (error?.code === 'P0001') return res.status(409).json({ error: 'Ye trip aapko assigned nahi hai ya status transition allowed nahi hai.' });
    if (error) throw error;
    return res.json({ ok: true, booking: data });
  } catch (error) { return next(error); }
});

export default router;
