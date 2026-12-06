import { z } from 'zod';
import { registerCustomer, issueCustomerSession, loginCustomer, listCustomerBookings, revokeCustomerSession } from './customer.service.js';

const loginSchema = z.object({
  phone: z.string().regex(/^[6-9]\d{9}$/),
  key: z.string().regex(/^[0-9A-Fa-f]{6}$/),
});
const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().regex(/^[6-9]\d{9}$/),
});

export async function postCustomerRegister(req, res, next) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Naam aur valid 10-digit mobile number enter karein.' });
  try {
    const { customer, accessKey } = await registerCustomer(parsed.data);
    const session = await issueCustomerSession(customer.id);
    return res.status(201).json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      accessKey,
      customer: { name: customer.full_name, phone: customer.phone },
    });
  } catch (error) { return next(error); }
}

export async function postCustomerLogin(req, res, next) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Mobile number aur RideYou Key check karein.' });
  try {
    const customer = await loginCustomer(parsed.data.phone, parsed.data.key);
    const session = await issueCustomerSession(customer.id);
    return res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      customer: { name: customer.full_name, phone: customer.phone },
    });
  } catch (error) { return next(error); }
}

export async function getCustomerBookings(req, res, next) {
  try {
    const bookings = await listCustomerBookings(req.customer.id);
    return res.json({
      ok: true,
      bookings,
      customer: { name: req.customer.full_name, phone: req.customer.phone },
    });
  } catch (error) { return next(error); }
}

export async function postCustomerLogout(req, res, next) {
  try {
    await revokeCustomerSession(req.customerSessionId);
    return res.json({ ok: true });
  } catch (error) { return next(error); }
}
