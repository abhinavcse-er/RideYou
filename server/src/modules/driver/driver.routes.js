import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { requireFirebaseDriver } from '../../middleware/firebase-driver-auth.js';
import { supabase } from '../../config/supabase.js';

const router = Router();
router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false }));
router.use(requireFirebaseDriver);

router.get('/me', (req, res) => res.json({
  ok: true,
  driver: {
    id: req.driver.id,
    fullName: req.driver.full_name,
    phone: req.driver.phone,
    email: req.driver.email,
  },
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
    const { data, error } = await supabase.rpc('driver_set_trip_status_firebase', {
      p_booking_id: req.params.id,
      p_status: parsed.data.status,
      p_driver_id: req.driver.id,
      p_firebase_uid: req.firebaseUser.uid,
    });
    if (error?.code === 'P0001') return res.status(409).json({ error: 'Ye trip aapko assigned nahi hai ya status transition allowed nahi hai.' });
    if (error) throw error;
    return res.json({ ok: true, booking: data });
  } catch (error) { return next(error); }
});

export default router;
