import test from 'node:test';
import assert from 'node:assert/strict';
import { createBookingSchema } from '../src/modules/bookings/booking.schema.js';

const base = {
  vehicleId: '123e4567-e89b-12d3-a456-426614174000',
  pickup: 'Bettiah, Bihar',
  destination: 'Motihari, Bihar',
  rideDate: '2027-01-10',
  rideTime: '10:30',
  passengers: 2,
  tripType: 'outstation',
};

test('booking remains valid without coordinates for typed addresses', () => {
  assert.equal(createBookingSchema.safeParse(base).success, true);
});

test('booking accepts complete pickup and destination coordinate pairs', () => {
  const result = createBookingSchema.safeParse({
    ...base,
    pickupLat: 26.8025,
    pickupLon: 84.5028,
    destinationLat: 26.6481,
    destinationLon: 84.9162,
  });
  assert.equal(result.success, true);
});

test('booking rejects an incomplete coordinate pair', () => {
  const result = createBookingSchema.safeParse({ ...base, pickupLat: 26.8025 });
  assert.equal(result.success, false);
});

test('booking rejects coordinates outside valid latitude and longitude ranges', () => {
  assert.equal(createBookingSchema.safeParse({ ...base, pickupLat: 91, pickupLon: 84 }).success, false);
  assert.equal(createBookingSchema.safeParse({ ...base, destinationLat: 26, destinationLon: 181 }).success, false);
});
