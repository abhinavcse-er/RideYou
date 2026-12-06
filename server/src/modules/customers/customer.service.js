import { supabase } from '../../config/supabase.js';
import { generateAccessKey, hashAccessKey, createSessionToken, hashSessionToken } from '../auth/access-key.js';

function unavailable() {
  const error = new Error('Customer account service abhi available nahi hai.');
  error.status = 503;
  return error;
}

function invalidCredentials() {
  const error = new Error('Mobile number ya RideYou Key sahi nahi hai.');
  error.status = 401;
  return error;
}

export async function registerCustomer({ name, phone }) {
  if (!supabase) throw unavailable();

  const { data: existing, error: lookupError } = await supabase
    .from('customer_accounts').select('id').eq('phone', phone).maybeSingle();
  if (lookupError) throw lookupError;
  if (existing) {
    const error = new Error('Is mobile number par account pehle se hai. Apni RideYou Key se login karein ya Admin se contact karein.');
    error.status = 409;
    throw error;
  }

  const accessKey = generateAccessKey();
  const { data: customer, error } = await supabase.from('customer_accounts')
    .insert({
      full_name: name,
      phone,
      password_hash: null,
      access_key_hash: hashAccessKey(accessKey),
    })
    .select('id,full_name,phone')
    .single();

  if (error?.code === '23505') {
    const conflict = new Error('Is mobile number par account pehle se hai. Apni RideYou Key se login karein.');
    conflict.status = 409;
    throw conflict;
  }
  if (error) throw error;
  return { customer, accessKey };
}

export async function loginCustomer(phone, accessKey) {
  if (!supabase) throw unavailable();
  const keyHash = hashAccessKey(accessKey);
  if (!keyHash) throw invalidCredentials();

  const { data: customer, error } = await supabase.from('customer_accounts')
    .select('id,full_name,phone')
    .eq('phone', phone)
    .eq('access_key_hash', keyHash)
    .maybeSingle();
  if (error) throw error;
  if (!customer) throw invalidCredentials();
  return customer;
}

export async function issueCustomerSession(customerId) {
  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await supabase.from('customer_sessions').insert({
    customer_account_id: customerId,
    token_hash: hashSessionToken(token),
    expires_at: expiresAt,
  });
  if (error) throw error;
  return { token, expiresAt };
}

export async function findCustomerSession(token) {
  if (!supabase || !token) return null;
  const { data, error } = await supabase.from('customer_sessions')
    .select('id,customer_account_id,expires_at,customer_accounts(id,full_name,phone)')
    .eq('token_hash', hashSessionToken(token))
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function listCustomerBookings(customerId) {
  const { data, error } = await supabase.from('bookings')
    .select('id,reference,pickup,destination,ride_at,status,quoted_fare,passengers,trip_type,vehicles(vehicle_name,vehicle_class,registration_number),drivers(full_name)')
    .eq('customer_account_id', customerId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  const bookings = data || [];
  const ids = bookings.filter(item => ['assigned', 'started'].includes(item.status)).map(item => item.id);
  if (!ids.length) return bookings;
  const { data: otpRows, error: otpError } = await supabase.from('booking_trip_otps')
    .select('booking_id,stage,code,expires_at')
    .in('booking_id', ids)
    .in('stage', ['pickup', 'customer_completion'])
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString());
  if (otpError) throw otpError;
  const otpMap = new Map((otpRows || []).map(row => [row.booking_id + ':' + row.stage, row]));
  return bookings.map(item => ({
    ...item,
    pickupOtp: otpMap.get(item.id + ':pickup')?.code || null,
    pickupOtpExpiresAt: otpMap.get(item.id + ':pickup')?.expires_at || null,
    completionOtp: otpMap.get(item.id + ':customer_completion')?.code || null,
    completionOtpExpiresAt: otpMap.get(item.id + ':customer_completion')?.expires_at || null,
  }));
}

export async function revokeCustomerSession(sessionId) {
  if (!supabase || !sessionId) return;
  const { error } = await supabase.from('customer_sessions').delete().eq('id', sessionId);
  if (error) throw error;
}
