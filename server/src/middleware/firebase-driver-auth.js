import { firebaseAdminAuth } from '../config/firebase-admin.js';
import { supabase } from '../config/supabase.js';
import { isVerifiedActiveDriver } from '../modules/driver/driver.policy.js';

export async function requireFirebaseDriver(req, res, next) {
  if (!firebaseAdminAuth) {
    return res.status(503).json({ error: 'Driver Google login is not configured on the server.' });
  }
  if (!supabase) {
    return res.status(503).json({ error: 'Database service is not configured.' });
  }

  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Google sign-in required.' });

  try {
    const identity = await firebaseAdminAuth.verifyIdToken(token, true);
    const email = String(identity.email || '').trim().toLowerCase();

    if (
      identity.firebase?.sign_in_provider !== 'google.com' ||
      identity.email_verified !== true ||
      !email ||
      !identity.uid
    ) {
      return res.status(403).json({ error: 'Verified Google account required.' });
    }

    const { data: driver, error: lookupError } = await supabase
      .from('drivers')
      .select('id,email,firebase_uid,full_name,phone,owner_id,admin_id,verification_status,active')
      .eq('email', email)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (!driver) {
      return res.status(403).json({ error: 'This Gmail is not registered by a RideYou Admin as a Driver.' });
    }
    if (!isVerifiedActiveDriver(driver)) {
      return res.status(403).json({ error: 'Driver account is inactive or not verified.' });
    }

    if (driver.firebase_uid && driver.firebase_uid !== identity.uid) {
      return res.status(403).json({ error: 'This Driver account is already linked to another Google identity.' });
    }

    let linkedDriver = driver;
    if (!driver.firebase_uid) {
      const { data: linked, error: linkError } = await supabase
        .from('drivers')
        .update({ firebase_uid: identity.uid })
        .eq('id', driver.id)
        .is('firebase_uid', null)
        .select('id,email,firebase_uid,full_name,phone,owner_id,admin_id,verification_status,active')
        .maybeSingle();

      if (linkError) throw linkError;

      if (linked) {
        linkedDriver = linked;
      } else {
        const { data: current, error: currentError } = await supabase
          .from('drivers')
          .select('id,email,firebase_uid,full_name,phone,owner_id,admin_id,verification_status,active')
          .eq('id', driver.id)
          .maybeSingle();

        if (currentError) throw currentError;
        if (!current || current.firebase_uid !== identity.uid) {
          return res.status(403).json({ error: 'Driver Google account linking conflict. Contact the RideYou Admin.' });
        }
        linkedDriver = current;
      }
    }

    req.firebaseUser = { uid: identity.uid, email };
    req.driver = linkedDriver;
    return next();
  } catch (error) {
    if (['auth/id-token-expired', 'auth/id-token-revoked', 'auth/user-disabled', 'auth/argument-error', 'auth/invalid-argument', 'auth/invalid-id-token'].includes(error?.code)) {
      return res.status(401).json({ error: 'Google sign-in expired or invalid. Please sign in again.' });
    }
    return next(error);
  }
}
