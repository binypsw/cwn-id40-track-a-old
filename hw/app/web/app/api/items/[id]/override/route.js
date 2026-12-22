import { tx } from '../../../../../lib/db.js';
import { requireApiRole, json, fail } from '../../../../../lib/http.js';
import { OVERRIDE_STATUSES, isReasonValid } from '../../../../../lib/rules.js';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request, { params }) {
  const auth = await requireApiRole(['reviewer']); // G8/G12
  if (auth.response) return auth.response;
  const { id } = await params;
  let body = {};
  try {
    body = await request.json();
  } catch {
    /* validated below */
  }
  const newStatus = String(body.status ?? '');
  const reason = String(body.reason ?? '');
  if (!OVERRIDE_STATUSES.includes(newStatus)) return fail(400, 'สถานะใหม่ไม่ถูกต้อง', { code: 'BAD_STATUS' });
  if (!isReasonValid(reason)) return fail(400, 'เหตุผลต้องยาวอย่างน้อย 10 ตัวอักษร (ไม่นับช่องว่างหัวท้าย)', { code: 'REASON_TOO_SHORT' });
  if (!UUID.test(id)) return fail(404, 'ไม่พบรายการ');

  const out = await tx(async (c) => {
    const cur = await c.query('SELECT id, state, status FROM items WHERE id = $1 FOR UPDATE', [id]);
    if (cur.rowCount === 0) return { code: 404, error: 'ไม่พบรายการ' };
    const it = cur.rows[0];
    if (it.state !== 'DONE') return { code: 409, error: 'แก้ผลได้เฉพาะรายการที่ประมวลผลเสร็จแล้ว' };
    await c.query('INSERT INTO overrides (item_id, old_status, new_status, reason, by_user) VALUES ($1,$2,$3,$4,$5)', [
      id,
      it.status,
      newStatus,
      reason.trim(),
      auth.user.username,
    ]);
    await c.query('UPDATE items SET status = $2 WHERE id = $1', [id, newStatus]);
    return { ok: true, old: it.status };
  });
  if (!out.ok) return fail(out.code, out.error);
  return json({ ok: true, id, old_status: out.old, new_status: newStatus });
}
