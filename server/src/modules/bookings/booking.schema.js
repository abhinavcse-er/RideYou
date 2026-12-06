import { z } from 'zod';

const latitude = z.number().finite().min(-90).max(90).optional();
const longitude = z.number().finite().min(-180).max(180).optional();

export const createBookingSchema = z.object({
  vehicleId: z.string().uuid(),
  pickup: z.string().trim().min(2).max(180),
  destination: z.string().trim().min(2).max(180),
  pickupLat: latitude,
  pickupLon: longitude,
  destinationLat: latitude,
  destinationLon: longitude,
  rideDate: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/),
  rideTime: z.string().regex(/^([01]\\d|2[0-3]):[0-5]\\d$/),
  passengers: z.coerce.number().int().min(1).max(8),
  tripType: z.enum(['local', 'outstation']).default('local'),
  note: z.string().trim().max(500).optional().default(''),
}).superRefine((data, ctx) => {
  for (const [latKey, lonKey, label] of [
    ['pickupLat', 'pickupLon', 'Pickup'],
    ['destinationLat', 'destinationLon', 'Destination'],
  ]) {
    const hasLat = data[latKey] !== undefined;
    const hasLon = data[lonKey] !== undefined;
    if (hasLat !== hasLon) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [latKey], message: label + ' coordinates must include both latitude and longitude.' });
    }
  }
});
