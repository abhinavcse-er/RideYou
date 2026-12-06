import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { supabase } from '../../config/supabase.js';
import { loginDriver, findDriverSession, revokeDriverSession } from './driver.auth.js';

const router = Router();
router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false }));
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Bahut attempts hue. 15 minute baad try karein.' } });
const otpLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'OTP attempts limit ho gaye. 15 minute baad try karein.' } });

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
  const parsed = z.object({ phone: z.string().regex(/^[6-9]\d{9}$/), key: z.string().regex(/^[0-9A-Fa-f]{6}$/) }).safeParse(req.body);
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
  try { await revokeDriverSession(req.driverSessionId); return res.json({ ok: true }); }
  catch (error) { return next(error); }
});
router.get('/me', (req, res) => res.json({ ok: true, driver: { id: req.driver.id, fullName: req.driver.full_name, phone: req.driver.phone } }));

router.get('/bookings', async (req, res, next) => {
  try {
    const { data, error } = await supabase.from('bookings')
      .select('id,reference,customer_name,customer_phone,pickup,destination,pickup_lat,pickup_lon,destination_lat,destination_lon,ride_at,ride_end_at,passengers,trip_type,status,customer_account_id,vehicles(vehicle_name,vehicle_class,registration_number)')
      .eq('driver_id', req.driver.id).in('status', ['assigned', 'started'])
      .order('ride_at', { ascending: true }).limit(50);
    if (error) throw error;
    const rows = data || [];
    const ids = rows.map(row => row.id);
    let otpRows = [];
    if (ids.length) {
      const result = await supabase.from('booking_trip_otps')
        .select('booking_id,stage,code,expires_at,used_at')
        .in('booking_id', ids).eq('stage', 'admin_completion')
        .is('used_at', null).gt('expires_at', new Date().toISOString());
      if (result.error) throw result.error;
      otpRows = result.data || [];
    }
    const otpByBooking = new Map(otpRows.map(row => [row.booking_id, row]));
    return res.json({ ok: true, bookings: rows.map(row => ({ ...row, adminOtp: otpByBooking.get(row.id)?.code || null, adminOtpExpiresAt: otpByBooking.get(row.id)?.expires_at || null })) });
  } catch (error) { return next(error); }
});

router.post('/bookings/:id/otp/request', otpLimiter, async (req, res, next) => {
  try {
    if (!z.string().uuid().safeParse(req.params.id).success) return res.status(400).json({ error: 'Invalid booking id.' });
    const parsed = z.object({ stage: z.enum(['pickup', 'customer_completion', 'admin_completion']) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid OTP stage.' });
    const stage = parsed.data.stage;
    const { data: booking, error } = await supabase.from('bookings')
      .select('id,status,driver_id,admin_id').eq('id', req.params.id).eq('driver_id', req.driver.id).maybeSingle();
    if (error) throw error;
    if (!booking) return res.status(404).json({ error: 'Assigned trip nahi mili.' });
    if ((stage === 'pickup' && booking.status !== 'assigned') || (stage !== 'pickup' && booking.status !== 'started')) {
      return res.status(409).json({ error: 'Is stage ke liye trip status sahi nahi hai.' });
    }
    if (stage === 'customer_completion') {
      const { data: previousOtp, error: previousOtpError } = await supabase.from('booking_trip_otps')
        .select('used_at').eq('booking_id', booking.id).eq('stage', 'customer_completion').maybeSingle();
      if (previousOtpError) throw previousOtpError;
      if (previousOtp?.used_at) return res.status(409).json({ error: 'Customer completion OTP already verified. Ab Admin final OTP request/verify karein.' });
    }
    if (stage === 'admin_completion') {
      const { data: customerOtp, error: customerOtpError } = await supabase.from('booking_trip_otps')
        .select('used_at').eq('booking_id', booking.id).eq('stage', 'customer_completion').maybeSingle();
      if (customerOtpError) throw customerOtpError;
      if (!customerOtp?.used_at) return res.status(409).json({ error: 'Pehle Customer completion OTP verify karein.' });
    }
    const now = new Date();
    const { data: existing, error: existingError } = await supabase.from('booking_trip_otps')
      .select('code,expires_at,used_at,attempts').eq('booking_id', booking.id).eq('stage', stage).maybeSingle();
    if (existingError) throw existingError;
    let code = existing?.code;
    const stillValid = existing && !existing.used_at && new Date(existing.expires_at) > now && existing.attempts < 5;
    if (!stillValid) {
      code = String(randomInt(0, 10000)).padStart(4, '0');
      const { error: saveError } = await supabase.from('booking_trip_otps').upsert({
        booking_id: booking.id, stage, code,
        expires_at: new Date(now.getTime() + 12 * 60 * 60 * 1000).toISOString(),
        used_at: null, attempts: 0,
      }, { onConflict: 'booking_id,stage' });
      if (saveError) throw saveError;
    }
    if (stage === 'admin_completion') {
      return res.json({ ok: true, stage, code, message: 'Yeh Admin verification OTP Admin ko batayein.' });
    }
    return res.json({ ok: true, stage, message: 'OTP Customer Dashboard par dikhega. Customer se OTP lekar verify karein.' });
  } catch (error) { return next(error); }
});

router.post('/bookings/:id/otp/verify', otpLimiter, async (req, res, next) => {
  try {
    if (!z.string().uuid().safeParse(req.params.id).success) return res.status(400).json({ error: 'Invalid booking id.' });
    const parsed = z.object({ stage: z.enum(['pickup', 'customer_completion']), code: z.string().regex(/^\d{4}$/) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: '4-digit OTP enter karein.' });
    const { data: booking, error: bookingError } = await supabase.from('bookings')
      .select('id,status,driver_id').eq('id', req.params.id).eq('driver_id', req.driver.id).maybeSingle();
    if (bookingError) throw bookingError;
    if (!booking) return res.status(404).json({ error: 'Assigned trip nahi mili.' });
    const expectedStatus = parsed.data.stage === 'pickup' ? 'assigned' : 'started';
    if (booking.status !== expectedStatus) return res.status(409).json({ error: 'Trip status badal chuka hai. Refresh karein.' });
    const { data: consumed, error } = await supabase.rpc('consume_booking_trip_otp', {
      p_booking_id: booking.id, p_stage: parsed.data.stage, p_code: parsed.data.code,
    });
    if (error) throw error;
    if (!consumed) return res.status(400).json({ error: 'OTP galat, expire ya already use ho chuka hai. Customer/Admin se naya OTP request karein.' });
    if (parsed.data.stage === 'pickup') {
      const { data: result, error: statusError } = await supabase.rpc('driver_set_trip_status_access_key', {
        p_booking_id: booking.id, p_status: 'started', p_driver_id: req.driver.id,
      });
      if (statusError) throw statusError;
      return res.json({ ok: true, stage: 'pickup', booking: result, message: 'Pickup OTP verified. Trip start ho gayi.' });
    }
    const code = String(randomInt(0, 10000)).padStart(4, '0');
    const { error: saveError } = await supabase.from('booking_trip_otps').upsert({
      booking_id: booking.id, stage: 'admin_completion', code,
      expires_at: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
      used_at: null, attempts: 0,
    }, { onConflict: 'booking_id,stage' });
    if (saveError) throw saveError;
    return res.json({ ok: true, stage: 'admin_completion', adminCode: code, message: 'Customer completion verified. Admin OTP Admin ko batayein.' });
  } catch (error) { return next(error); }
});

export default router;
