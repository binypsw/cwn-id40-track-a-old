import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { getConfig } from './config.js';
export { hashPassword, verifyPassword } from './password.js';

export const COOKIE_NAME = 'sg_session';
const SESSION_TTL_SEC = 8 * 3600;

function sign(payload) {
  return crypto.createHmac('sha256', getConfig().sessionSecret).update(payload).digest('base64url');
}

export function makeSessionValue(username) {
  const payload = Buffer.from(JSON.stringify({ u: username, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function readSessionValue(value) {
  if (!value || !value.includes('.')) return null;
  const [payload, sig] = value.split('.');
  const good = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(good);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.u || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data.u;
  } catch {
    return null;
  }
}

export const sessionCookieOptions = { httpOnly: true, sameSite: 'lax', path: '/', maxAge: SESSION_TTL_SEC };

/** Current user from the session cookie, or null. Loads role and unit from the DB. */
export async function currentUser() {
  const { query, ensureSchema } = await import('./db.js');
  const jar = await cookies();
  const username = readSessionValue(jar.get(COOKIE_NAME)?.value);
  if (!username) return null;
  await ensureSchema();
  const { rows } = await query('SELECT username, role, unit FROM users WHERE username = $1', [username]);
  return rows[0] || null;
}
