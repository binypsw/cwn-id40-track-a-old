import { requireApiRole, json } from '../../../lib/http.js';
import { listResults } from '../../../lib/repo.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireApiRole(['staff', 'reviewer']);
  if (auth.response) return auth.response;
  const items = await listResults(auth.user);
  return json({ role: auth.user.role, unit: auth.user.unit, items });
}
