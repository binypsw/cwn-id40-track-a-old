import { NextResponse } from 'next/server';
import { currentUser } from './auth.js';
import { getConfig } from './config.js';
import { ensureSchema } from './db.js';

export function json(body, status = 200, headers = {}) {
  return NextResponse.json(body, { status, headers });
}

export function fail(status, error, extra = {}, headers = {}) {
  return json({ error, ...extra }, status, headers);
}

/** Returns { user } or { response } (401/403). */
export async function requireApiRole(roles) {
  await ensureSchema();
  const user = await currentUser();
  if (!user) return { response: fail(401, 'ยังไม่ได้เข้าสู่ระบบ', { code: 'UNAUTHENTICATED' }) };
  if (!roles.includes(user.role)) return { response: fail(403, 'ไม่มีสิทธิ์ใช้งานส่วนนี้', { code: 'FORBIDDEN' }) };
  return { user };
}

/** Test API gate: ENABLE_TEST_API=1 and X-Test-Key. Returns a response when denied. */
export function testApiDenied(request) {
  const cfg = getConfig();
  if (!cfg.enableTestApi) return fail(404, 'test api disabled');
  if (!cfg.testKey || request.headers.get('x-test-key') !== cfg.testKey) return fail(403, 'bad test key');
  return null;
}
