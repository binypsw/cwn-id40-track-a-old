import { query, ensureSchema } from '../../../../lib/db.js';
import { json, fail, testApiDenied } from '../../../../lib/http.js';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const denied = testApiDenied(request);
  if (denied) return denied;
  await ensureSchema();
  let body = {};
  try {
    body = await request.json();
  } catch {
    /* handled below */
  }
  if (typeof body.paused !== 'boolean') return fail(400, 'body must be {"paused": true|false}');
  await query('UPDATE dispatch_state SET paused = $1 WHERE id = 1', [body.paused]);
  return json({ ok: true, paused: body.paused });
}
