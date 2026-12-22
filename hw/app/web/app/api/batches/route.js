import crypto from 'node:crypto';
import { tx } from '../../../lib/db.js';
import { getConfig } from '../../../lib/config.js';
import { requireApiRole, json, fail } from '../../../lib/http.js';
import {
  MAX_BATCH,
  MAX_FILE_BYTES,
  MAX_URGENT_BATCH,
  QUEUE_CEILING,
  detectImageKind,
  retryAfterSeconds,
} from '../../../lib/rules.js';

export const dynamic = 'force-dynamic';

function truthy(v) {
  return ['1', 'true', 'on', 'yes'].includes(String(v ?? '').toLowerCase());
}

export async function POST(request) {
  const auth = await requireApiRole(['staff']); // G12: only staff submit
  if (auth.response) return auth.response;
  const user = auth.user;
  const cfg = getConfig();
  const bug = cfg.bugMode; // BUG_MODE=1 -> B2 and B3 below

  let form;
  try {
    form = await request.formData();
  } catch {
    return fail(400, 'อ่านข้อมูลที่ส่งมาไม่ได้ (ต้องเป็น multipart/form-data)', { code: 'BAD_FORM' });
  }
  const files = [];
  for (const [, v] of form.entries()) if (typeof v !== 'string') files.push(v);
  const urgent = truthy(form.get('urgent'));
  const size = files.length;

  // G1
  if (size < 1) return fail(400, 'ต้องเลือกไฟล์อย่างน้อย 1 ไฟล์', { code: 'G1_EMPTY' });
  if (size > MAX_BATCH) return fail(400, `ชุดละไม่เกิน ${MAX_BATCH} ไฟล์ (ส่งมา ${size})`, { code: 'G1_TOO_MANY' });

  // G3 (B2: with BUG_MODE=1 the edge is >= 5 instead of > 5)
  if (urgent) {
    const tooBig = bug ? size >= MAX_URGENT_BATCH : size > MAX_URGENT_BATCH;
    if (tooBig) return fail(400, `ชุดด่วนมีได้ไม่เกิน ${MAX_URGENT_BATCH} ไฟล์ (ส่งมา ${size})`, { code: 'G3_URGENT_TOO_MANY' });
  }

  // G2: every file is checked before anything is stored
  const prepared = [];
  for (const f of files) {
    if (f.size > MAX_FILE_BYTES) return fail(400, `ไฟล์ ${f.name} ใหญ่เกิน 5 MB`, { code: 'G2_TOO_LARGE' });
    const bytes = Buffer.from(await f.arrayBuffer());
    if (bytes.length > MAX_FILE_BYTES) return fail(400, `ไฟล์ ${f.name} ใหญ่เกิน 5 MB`, { code: 'G2_TOO_LARGE' });
    if (!detectImageKind(f.name, bytes)) return fail(400, `ไฟล์ ${f.name} ต้องเป็นภาพ JPG หรือ PNG ที่เปิดได้จริง`, { code: 'G2_BAD_TYPE' });
    prepared.push({ name: f.name, bytes });
  }

  // Test hook: let the checker place a batch at a chosen instant (G9 day boundary).
  let createdAt = null;
  const testTime = request.headers.get('x-test-time');
  if (testTime && cfg.enableTestApi && request.headers.get('x-test-key') === cfg.testKey) {
    const t = Date.parse(testTime);
    if (!Number.isNaN(t)) createdAt = new Date(t);
  }

  const result = await tx(async (c) => {
    if (!urgent) {
      // G6: count and insert under one advisory lock so concurrent batches cannot both pass.
      await c.query('SELECT pg_advisory_xact_lock(6)');
      const p = (await c.query(`SELECT count(*)::int AS n FROM items WHERE NOT urgent AND state IN ('QUEUED','PROCESSING')`)).rows[0].n;
      // B3: with BUG_MODE=1 the edge is P+n >= 200 instead of > 200
      const over = bug ? p + size >= QUEUE_CEILING : p + size > QUEUE_CEILING;
      if (over) return { rejected: true, retryAfter: retryAfterSeconds(p, size) || 60, pending: p };
    }
    const batchId = crypto.randomUUID();
    const ts = createdAt || new Date();
    await c.query('INSERT INTO batches (id, submitted_by, unit, urgent, size, created_at) VALUES ($1,$2,$3,$4,$5,$6)', [
      batchId,
      user.username,
      user.unit,
      urgent,
      size,
      ts,
    ]);
    const ids = [];
    for (let i = 0; i < prepared.length; i += 1) {
      const id = crypto.randomUUID();
      ids.push(id);
      await c.query(
        `INSERT INTO items (id, batch_id, item_no, file_name, unit, urgent, state, image, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,'QUEUED',$7,$8)`,
        [id, batchId, i + 1, prepared[i].name, user.unit, urgent, prepared[i].bytes, ts],
      );
    }
    return { rejected: false, batchId, ids };
  });

  if (result.rejected) {
    return fail(
      429,
      `คิวปกติเต็ม (ค้างอยู่ ${result.pending} จาก ${QUEUE_CEILING}) ลองใหม่ในอีก ${result.retryAfter} วินาที`,
      { code: 'G6_QUEUE_FULL', retry_after: result.retryAfter },
      { 'Retry-After': String(result.retryAfter) },
    );
  }
  return json({ ok: true, batch_id: result.batchId, size, urgent, item_ids: result.ids }, 201);
}
