import { query, ensureSchema } from '../../../lib/db.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureSchema();
    await query('SELECT 1');
    return Response.json({ status: 'ok' });
  } catch (e) {
    return Response.json({ status: 'starting', detail: String(e?.message || e) }, { status: 503 });
  }
}
