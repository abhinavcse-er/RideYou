import { randomBytes } from 'node:crypto';
import { supabase } from '../../config/supabase.js';

export async function createPublicBooking(data, customerAccountId) {
  if (!supabase) {
    const error = new Error('Booking service is not configured.');
    error.status = 503;
    throw error;
  }

  const rideAt = new Date(`${data.rideDate}T${data.rideTime}:00+05:30`);
  if (Number.isNaN(rideAt.getTime()) || rideAt.getTime() < Date.now() + 30 * 60 * 1000) {
    const error = new Error('Ride kam se kam 30 minute baad ke liye book karein.');
    error.status = 400;
    throw error;
  }

  const { data: vehicle, error: vehicleError } = await supabase
    .from('vehicles')
    .select('id, seats, status, vehicle_class, admin_id')
    .eq('id', data.vehicleId)
    .eq('status', 'active')
    .maybeSingle();
  if (vehicleError) throw vehicleError;
  if (!vehicle || !['hatchback','sedan','suv','muv','van','luxury'].includes(vehicle.vehicle_class) || vehicle.seats < data.passengers) {
    const error = new Error('Selected gaadi ab available nahi hai ya passenger capacity kam hai.');
    error.status = 409;
    throw error;
  }

  const reference = `RY-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;
  const { error } = await supabase.from('bookings').insert({
    reference,
    vehicle_id: data.vehicleId,
    admin_id: vehicle.admin_id,
    customer_name: data.name,
    customer_phone: data.phone,
    customer_account_id: customerAccountId,
    pickup: data.pickup,
    destination: data.destination,
    pickup_lat: data.pickupLat ?? null,
    pickup_lon: data.pickupLon ?? null,
    destination_lat: data.destinationLat ?? null,
    destination_lon: data.destinationLon ?? null,
    ride_at: rideAt.toISOString(),
    passengers: data.passengers,
    trip_type: data.tripType,
    customer_note: data.note || null,
    status: 'requested',
  });

  if (error) {
    console.error('Booking insert failed:', { code: error.code || 'database_error', message: error.message, details: error.details, hint: error.hint });
    const saveError = new Error('Booking save nahi ho payi. Kripya dobara try karein.');
    saveError.status = 500;
    throw saveError;
  }

  return { reference };
}
