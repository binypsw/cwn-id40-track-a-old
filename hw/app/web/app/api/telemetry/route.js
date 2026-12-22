import { requireApiRole, json } from '../../../lib/http.js';
import { pendingNormal, upstreamRows } from '../../../lib/repo.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireApiRole(['admin']);
  if (auth.response) return auth.response;
  const [pending, upstreams] = await Promise.all([pendingNormal(), upstreamRows()]);
  return json({ pending, upstreams });
}
