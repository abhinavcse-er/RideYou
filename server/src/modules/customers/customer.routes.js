import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { postCustomerRegister, postCustomerLogin, getCustomerBookings, postCustomerLogout } from './customer.controller.js';
import { requireCustomer } from './customer.middleware.js';

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Bahut attempts hue. 15 minute baad try karein.' },
});
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Registration attempts limit ho gaye. Baad mein try karein.' },
});

router.post('/register', registerLimiter, postCustomerRegister);
router.post('/login', loginLimiter, postCustomerLogin);
router.get('/bookings', requireCustomer, getCustomerBookings);
router.post('/logout', requireCustomer, postCustomerLogout);
export default router;
