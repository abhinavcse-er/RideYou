import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { supabase } from '../../config/supabase.js';
import { loginDriver, findDriverSession, revokeDriverSession } from './driver.auth.js';

const router = Router();
router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Bahut attempts hue. 15 minute baad try karein.' },
});

async function requireDriverSession(req, res, next) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return res.status(401).json({ error: 'Mobile number aur RideYou Key se login karein.' });
  try {
    const found = await findDriverSession(token);
    if (!found) return res.status(401).json({ error: 'Driver session expire ho gaya. Dobara Key se login karein.' });
    req.driver = found.driver;
    req.driverSessionId = found.session.id;
    return next();
  } catch (error) { return next(error); }
}

router.post('/login', loginLimiter, async (req, res, next) => {
  const parsed = z.object({
    phone: z.string().regex(/^[6-9]\d{9}$/),
    key: z.string().regex(/^[0-9A-Fa-f]{6}$/),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid mobile number aur RideYou Key enter karein.' });
  try {
    const result = await loginDriver(parsed.data.phone, parsed.data.key);
    return res.json({ ok: true, token: result.token, expiresAt: result.expiresAt, driver: result.driver });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    return next(error);
  }
});

router.use(requireDriverSession);

router.post('/logout', async (req, res, next) => {
  try {
    await revokeDriverSession(req.driverSessionId);
    return res.json({ ok: true });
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
    const { data, error } = await supabase.rpc('driver_set_trip_status_access_key', {
      p_booking_id: req.params.id,
      p_status: parsed.data.status,
      p_driver_id: req.driver.id,
    });
    if (error?.code === 'P0001') return res.status(409).json({ error: 'Ye trip aapko assigned nahi hai ya status transition allowed nahi hai.' });
    if (error) throw error;
    return res.json({ ok: true, booking: data });
  } catch (error) { return next(error); }
});

export default router;
