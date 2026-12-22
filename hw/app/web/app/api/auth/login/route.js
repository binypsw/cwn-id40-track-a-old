import { NextResponse } from 'next/server';
import { query, ensureSchema } from '../../../../lib/db.js';
import { COOKIE_NAME, makeSessionValue, sessionCookieOptions, verifyPassword } from '../../../../lib/auth.js';
import { fail } from '../../../../lib/http.js';

export const dynamic = 'force-dynamic';

const HOME = { staff: '/submit', reviewer: '/results', admin: '/telemetry' };

export async function POST(request) {
  await ensureSchema();
  let body = {};
  try {
    body = await request.json();
  } catch {
    /* fall through */
  }
  const username = String(body.username ?? '');
  const password = String(body.password ?? '');
  const { rows } = await query('SELECT username, password_hash, role, unit FROM users WHERE username = $1', [username]);
  const u = rows[0];
  if (!u || !verifyPassword(password, u.password_hash)) {
    return fail(401, 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', { code: 'BAD_CREDENTIALS' });
  }
  const res = NextResponse.json({ username: u.username, role: u.role, unit: u.unit, home: HOME[u.role] });
  res.cookies.set(COOKIE_NAME, makeSessionValue(u.username), sessionCookieOptions);
  return res;
}
