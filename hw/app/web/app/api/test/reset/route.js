import { tx, ensureSchema } from '../../../../lib/db.js';
import { json, testApiDenied } from '../../../../lib/http.js';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const denied = testApiDenied(request);
  if (denied) return denied;
  await ensureSchema();
  await tx(async (c) => {
    // Serialise with the dispatcher's claim transaction.
    await c.query('SELECT 1 FROM dispatch_state WHERE id = 1 FOR UPDATE');
    await c.query('DELETE FROM batches'); // cascades to items, attempts, overrides
    await c.query('DELETE FROM upstream_events');
    await c.query('UPDATE dispatch_state SET urgent_streak = 0, last_seq = 0, paused = false WHERE id = 1');
  });
  return json({ ok: true });
}
