import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { supabase } from '../../config/supabase.js';

const admins = {
  md_kaif: {
    id: 'e5e66f08-8b8c-4b27-88f4-0e41b0b8c101',
    display_name: 'MD Kaif',
    hashEnv: 'ADMIN_MD_KAIF_PASSWORD_HASH',
    salt: 'rideyou-admin-md-kaif-v1',
  },
  sujeet_kumar: {
    id: 'e5e66f08-8b8c-4b27-88f4-0e41b0b8c102',
    display_name: 'Sujeet Kumar',
    hashEnv: 'ADMIN_SUJEET_PASSWORD_HASH',
    salt: 'rideyou-admin-sujeet-v1',
  },
};

const sessionSecret = () => process.env.ADMIN_SESSION_SECRET || '';
const sign = (payload) => createHmac('sha256', sessionSecret()).update(payload).digest('base64url');

export const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Bahut baar login try hua. 15 minute baad dobara try karein.' },
});

export async function loginAdmin(req, res) {
  const { admin: adminKey, password } = req.body || {};
  const admin = admins[adminKey];
  if (!sessionSecret() || !supabase || !admin || typeof password !== 'string' || password.length < 12 || password.length > 200) {
    return res.status(401).json({ error: 'Admin name ya password galat hai.' });
  }

  const expected = process.env[admin.hashEnv] || '';
  let valid = false;
  try {
    const actualBytes = scryptSync(password, admin.salt, 64);
    const expectedBytes = Buffer.from(expected, 'base64url');
    valid = expectedBytes.length === actualBytes.length && timingSafeEqual(actualBytes, expectedBytes);
  } catch {
    valid = false;
  }
  if (!valid) return res.status(401).json({ error: 'Admin name ya password galat hai.' });

  const { data: activeAdmin, error } = await supabase.from('admins')
    .select('id,display_name,active').eq('id', admin.id).maybeSingle();
  if (error) return res.status(503).json({ error: 'Admin service abhi available nahi hai.' });
  if (!activeAdmin?.active) return res.status(403).json({ error: 'Admin account active nahi hai.' });

  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({
    sub: activeAdmin.id,
    name: activeAdmin.display_name,
    iat: now,
    exp: now + 12 * 60 * 60,
    nonce: randomBytes(12).toString('base64url'),
  })).toString('base64url');
  return res.json({ ok: true, token: payload + '.' + sign(payload), admin: activeAdmin, expiresIn: 43200 });
}

export async function requireAdminSession(req, res, next) {
  const token = (req.headers.authorization || '').startsWith('Bearer ')
    ? req.headers.authorization.slice(7) : '';
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra || !sessionSecret()) {
    return res.status(401).json({ error: 'Admin login required.' });
  }
  try {
    const expected = Buffer.from(sign(payload));
    const actual = Buffer.from(signature);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      return res.status(401).json({ error: 'Admin session invalid hai.' });
    }
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!claims.sub || !Number.isInteger(claims.exp) || claims.exp <= Math.floor(Date.now() / 1000)) {
      return res.status(401).json({ error: 'Admin session expire ho gaya. Dobara login karein.' });
    }
    const { data, error } = await supabase.from('admins')
      .select('id,display_name,active').eq('id', claims.sub).maybeSingle();
    if (error) return res.status(503).json({ error: 'Admin service abhi available nahi hai.' });
    if (!data?.active) return res.status(403).json({ error: 'Admin access inactive hai.' });
    req.admin = data;
    // Password-only Admin identities intentionally have no Supabase Auth profile.
    req.user = { id: null, profile: { role: 'admin' } };
    return next();
  } catch {
    return res.status(401).json({ error: 'Admin session invalid hai.' });
  }
}
