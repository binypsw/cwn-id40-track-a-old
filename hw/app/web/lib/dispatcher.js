// Outbox dispatcher: a pool of workers inside the web process.
// Pick order (G4), seq numbers, retries (G5) and recovery follow docs/DESIGN.md section 6.

import { getConfig } from './config.js';
import { pool, query, tx, ensureSchema, refreshKnownUpstreams } from './db.js';
import { computeStatus, isValidAnswer, MAX_ATTEMPTS, URGENT_RUN } from './rules.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * G4: one transaction serialised by the dispatch_state row lock.
 * Returns the claimed item (with image) or null.
 */
export async function claimNext() {
  const c = await pool().connect();
  try {
    await c.query('BEGIN');
    const st = (await c.query('SELECT urgent_streak, last_seq, paused FROM dispatch_state WHERE id = 1 FOR UPDATE')).rows[0];
    if (!st || st.paused) {
      await c.query('COMMIT');
      return null;
    }
    const w = (
      await c.query(
        `SELECT EXISTS (SELECT 1 FROM items WHERE state = 'QUEUED' AND NOT urgent) AS normal_waiting,
                EXISTS (SELECT 1 FROM items WHERE state = 'QUEUED' AND urgent) AS urgent_waiting`,
      )
    ).rows[0];
    let wantUrgent;
    if (w.urgent_waiting && (st.urgent_streak < URGENT_RUN || !w.normal_waiting)) wantUrgent = true;
    else if (w.normal_waiting) wantUrgent = false;
    else {
      await c.query('COMMIT');
      return null;
    }
    const pick = await c.query(
      `SELECT id, seq FROM items WHERE state = 'QUEUED' AND urgent = $1
       ORDER BY created_at, item_no FOR UPDATE SKIP LOCKED LIMIT 1`,
      [wantUrgent],
    );
    if (pick.rowCount === 0) {
      await c.query('COMMIT');
      return null;
    }
    const row = pick.rows[0];
    let seq = row.seq;
    let lastSeq = st.last_seq;
    if (seq === null) {
      lastSeq += 1;
      seq = lastSeq;
    }
    const item = (
      await c.query(
        `UPDATE items SET state = 'PROCESSING', seq = $2, processing_since = now()
         WHERE id = $1 RETURNING id, file_name, attempts, urgent, image`,
        [row.id, seq],
      )
    ).rows[0];
    await c.query('UPDATE dispatch_state SET urgent_streak = $1, last_seq = $2 WHERE id = 1', [wantUrgent ? st.urgent_streak + 1 : 0, lastSeq]);
    await c.query('COMMIT');
    return item;
  } catch (e) {
    try {
      await c.query('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw e;
  } finally {
    c.release();
  }
}

function splitUpstream(header) {
  if (!header) return { final: null, failed: [] };
  const parts = header
    .split(',')
    .map((s) => s.trim().split(' ')[0])
    .filter((s) => s && s !== '-');
  if (parts.length === 0) return { final: null, failed: [] };
  return { final: parts[parts.length - 1], failed: parts.slice(0, -1) };
}

function mimeFor(name) {
  return name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
}

/** One HTTP request to AI_BASE_URL (G5: success = 200 + valid JSON schema). */
async function callUpstream(item, attemptNo) {
  const cfg = getConfig();
  const out = { ok: false, status: 0, upstream: null, failedUpstreams: [], requestId: null, error: null, result: null, latencyMs: 0 };
  const t0 = Date.now();
  try {
    const fd = new FormData();
    fd.append('file', new Blob([item.image], { type: mimeFor(item.file_name) }), item.file_name);
    const res = await fetch(`${cfg.aiBaseUrl}/detect`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.aiApiKey}`, 'X-Item-Id': item.id, 'X-Attempt': String(attemptNo) },
      body: fd,
      signal: AbortSignal.timeout(cfg.requestTimeoutMs),
    });
    out.status = res.status;
    out.requestId = res.headers.get('x-request-id');
    const up = splitUpstream(res.headers.get('x-upstream'));
    out.upstream = up.final;
    out.failedUpstreams = up.failed;
    const text = await res.text();
    if (res.status !== 200) {
      out.error = `HTTP ${res.status}`;
    } else {
      let body;
      try {
        body = JSON.parse(text);
      } catch {
        out.error = 'invalid JSON';
      }
      if (body && isValidAnswer(body.answer)) {
        out.ok = true;
        out.result = {
          answer: { P: body.answer.P, NH: body.answer.NH, NM: body.answer.NM, NV: body.answer.NV },
          boxes: Array.isArray(body.boxes) ? body.boxes : [],
          conf_threshold: body.conf_threshold ?? null,
          imgsz: body.imgsz ?? null,
        };
      } else if (body && !out.error) {
        out.error = 'schema mismatch';
      }
    }
  } catch (e) {
    out.error = e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'timeout' : String(e?.message || e);
  }
  out.latencyMs = Date.now() - t0;
  return out;
}

async function finalize(item, attemptNo, r) {
  const cfg = getConfig();
  await tx(async (c) => {
    const cur = await c.query(`SELECT id FROM items WHERE id = $1 AND state = 'PROCESSING' FOR UPDATE`, [item.id]);
    if (cur.rowCount === 0) return; // reset or sweeper took it
    await c.query(
      `INSERT INTO item_attempts (item_id, attempt_no, http_status, upstream, request_id, latency_ms, error)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [item.id, attemptNo, r.status, r.upstream, r.requestId, r.latencyMs, r.error],
    );
    for (const f of r.failedUpstreams) await c.query('INSERT INTO upstream_events (upstream, ok) VALUES ($1, false)', [f]);
    if (r.upstream) await c.query('INSERT INTO upstream_events (upstream, ok) VALUES ($1, $2)', [r.upstream, r.status === 200]);

    if (r.ok) {
      const status = computeStatus(r.result.answer, { bugMode: cfg.bugMode });
      await c.query(
        `UPDATE items SET state = 'DONE', status = $2, original_status = $2, model_result = $3, attempts = $4,
                upstream = $5, request_id = $6, finished_at = now(), processing_since = NULL, image = NULL
         WHERE id = $1`,
        [item.id, status, JSON.stringify(r.result), attemptNo, r.upstream, r.requestId],
      );
    } else if (attemptNo < MAX_ATTEMPTS) {
      await c.query(
        `UPDATE items SET state = 'QUEUED', attempts = $2, upstream = $3, request_id = $4, processing_since = NULL WHERE id = $1`,
        [item.id, attemptNo, r.upstream, r.requestId],
      );
    } else {
      await c.query(
        `UPDATE items SET state = 'ERROR', status = 'ERROR', original_status = 'ERROR', attempts = $2,
                upstream = $3, request_id = $4, finished_at = now(), processing_since = NULL, image = NULL
         WHERE id = $1`,
        [item.id, attemptNo, r.upstream, r.requestId],
      );
    }
  });
}

async function workerLoop(n) {
  for (;;) {
    try {
      const item = await claimNext();
      if (!item) {
        await sleep(80);
        continue;
      }
      const attemptNo = item.attempts + 1;
      const r = await callUpstream(item, attemptNo);
      await finalize(item, attemptNo, r);
    } catch (e) {
      console.error(`[dispatcher:${n}]`, e?.message || e);
      await sleep(500);
    }
  }
}

async function maintenanceLoop() {
  let tick = 0;
  for (;;) {
    await sleep(5000);
    tick += 1;
    try {
      // 6.4 recovery: PROCESSING for more than 90 s goes back to QUEUED without touching attempts.
      await query(
        `UPDATE items SET state = 'QUEUED', processing_since = NULL
         WHERE state = 'PROCESSING' AND processing_since < now() - make_interval(secs => $1)`,
        [getConfig().sweepAfterSec],
      );
      if (tick % 3 === 0) await refreshKnownUpstreams();
    } catch (e) {
      console.error('[dispatcher:maintenance]', e?.message || e);
    }
  }
}

export function startDispatcher() {
  const g = globalThis;
  if (g.__sgDispatcher) return;
  g.__sgDispatcher = true;
  const cfg = getConfig();
  ensureSchema()
    .then(() => {
      console.log(`[dispatcher] starting ${cfg.dispatchConcurrency} workers -> ${cfg.aiBaseUrl} (mode=${cfg.aiMode})`);
      for (let i = 0; i < cfg.dispatchConcurrency; i += 1) workerLoop(i);
      maintenanceLoop();
    })
    .catch((e) => {
      g.__sgDispatcher = false;
      console.error('[dispatcher] init failed', e?.message || e);
    });
}
