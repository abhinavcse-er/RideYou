import { supabase } from '../../config/supabase.js';
import { generateAccessKey, hashAccessKey, createSessionToken, hashSessionToken } from '../auth/access-key.js';
import { isVerifiedActiveDriver } from './driver.policy.js';

function unavailable() {
  const error = new Error('Driver account service abhi available nahi hai.');
  error.status = 503;
  return error;
}

export async function createDriverKey() {
  return generateAccessKey();
}

export async function loginDriver(phone, accessKey) {
  if (!supabase) throw unavailable();
  const keyHash = hashAccessKey(accessKey);
  if (!keyHash) {
    const error = new Error('Mobile number ya RideYou Key sahi nahi hai.');
    error.status = 401;
    throw error;
  }

  const { data: driver, error } = await supabase.from('drivers')
    .select('id,full_name,phone,admin_id,verification_status,active,access_key_hash')
    .eq('phone', phone)
    .maybeSingle();
  if (error) throw error;
  if (!driver || driver.access_key_hash !== keyHash) {
    const invalid = new Error('Mobile number ya RideYou Key sahi nahi hai.');
    invalid.status = 401;
    throw invalid;
  }
  if (!isVerifiedActiveDriver(driver)) {
    const denied = new Error('Driver account abhi active/approved nahi hai. Admin se sampark karein.');
    denied.status = 403;
    throw denied;
  }

  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const { error: sessionError } = await supabase.from('driver_sessions').insert({
    driver_id: driver.id,
    token_hash: hashSessionToken(token),
    expires_at: expiresAt,
  });
  if (sessionError) throw sessionError;

  return {
    token,
    expiresAt,
    driver: { id: driver.id, fullName: driver.full_name, phone: driver.phone },
  };
}

export async function findDriverSession(token) {
  if (!supabase || !token) return null;
  const { data: session, error } = await supabase.from('driver_sessions')
    .select('id,driver_id,expires_at')
    .eq('token_hash', hashSessionToken(token))
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  if (!session) return null;

  const { data: driver, error: driverError } = await supabase.from('drivers')
    .select('id,full_name,phone,admin_id,verification_status,active')
    .eq('id', session.driver_id)
    .maybeSingle();
  if (driverError) throw driverError;
  if (!driver || !isVerifiedActiveDriver(driver)) return null;
  return { session, driver };
}

export async function revokeDriverSession(sessionId) {
  if (!supabase || !sessionId) return;
  const { error } = await supabase.from('driver_sessions').delete().eq('id', sessionId);
  if (error) throw error;
}
