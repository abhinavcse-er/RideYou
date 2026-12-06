import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { isDatabaseConfigured } from './config/supabase.js';
import bookingRoutes from './modules/bookings/booking.routes.js';
import bookingAcceptRoutes from './modules/bookings/booking.accept.js';
import authRoutes from './modules/auth/auth.routes.js';
import customerRoutes from './modules/customers/customer.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import driverRoutes from './modules/driver/driver.routes.js';
import vehicleRoutes from './modules/vehicles/vehicle.routes.js';
import supportRoutes from './modules/support/support.routes.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet());
// RideYou is a public API consumed by the GitHub Pages web client and direct clients.
// CORS is not authentication: every protected route still enforces its own session/token.
// Reflect browser origins so preflight and error responses also carry CORS headers;
// this avoids opaque browser failures when CLIENT_ORIGIN differs between deployments.
app.use(cors({
 origin: true,
 methods: ['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS'],
 allowedHeaders: ['Content-Type','Authorization'],
 optionsSuccessStatus: 204,
 maxAge: 86400,
}));
app.options('*', cors());
app.use(express.json({limit:'20kb'}));
app.get('/api/health',(_req,res)=>res.json({ok:true,service:'rideyou-api',databaseConfigured:isDatabaseConfigured,environment:env.nodeEnv}));
app.use('/api/auth',authRoutes);
app.use('/api/customers',customerRoutes);
app.use('/api/admin',adminRoutes);
app.use('/api/driver',driverRoutes);
app.use('/api/vehicles',vehicleRoutes);
app.use('/api/support',supportRoutes);
app.use('/api/bookings',bookingAcceptRoutes);
app.use('/api/bookings',bookingRoutes);
app.use('/api',notFoundHandler);
app.use(errorHandler);
export default app;
