import { currentUser } from '../../../../lib/auth.js';
import { fail, json } from '../../../../lib/http.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  const u = await currentUser();
  if (!u) return fail(401, 'ยังไม่ได้เข้าสู่ระบบ');
  return json({ username: u.username, role: u.role, unit: u.unit });
}
