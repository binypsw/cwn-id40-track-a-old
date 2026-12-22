// Pure business rules for SiteGate (R1-R4, G1-G3, G6-G10).
// No I/O here: the same code is used for mock and GPU mode and by unit tests.

export const STATUS_RANK = { OK: 0, WARN: 1, ALERT: 2, INVALID: 3 };
export const FINAL_STATUSES = ['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR'];
export const OVERRIDE_STATUSES = ['OK', 'WARN', 'ALERT', 'INVALID'];

export const MAX_BATCH = 30; // G1
export const MAX_URGENT_BATCH = 5; // G3
export const MAX_FILE_BYTES = 5 * 1024 * 1024; // G2
export const QUEUE_CEILING = 200; // G6
export const MAX_ATTEMPTS = 3; // G5
export const URGENT_RUN = 4; // G4
export const MIN_REASON_CHARS = 10; // G8
export const RED_THRESHOLD_TENTHS = 900; // G10: 90.0 in units of 0.1%

function worst(a, b) {
  return STATUS_RANK[b] > STATUS_RANK[a] ? b : a;
}

/**
 * Every rule that fires for a model answer, with the reason.
 * counts = { P, NH, NM, NV } (integers). opts.bugMode flips R3 at its edge (B1).
 */
export function explain(counts, opts = {}) {
  const P = Number(counts.P);
  const NH = Number(counts.NH);
  const NM = Number(counts.NM);
  const NV = Number(counts.NV);
  const bugMode = Boolean(opts.bugMode);
  const hits = [];

  if (NH >= 1) hits.push({ rule: 'R1', status: 'ALERT', reason: `NH=${NH} >= 1` });

  if (NM === 1) hits.push({ rule: 'R2', status: 'WARN', reason: 'NM=1' });
  else if (NM >= 2) hits.push({ rule: 'R2', status: 'ALERT', reason: `NM=${NM} >= 2` });

  if (NV >= 1) {
    const lhs = NV * 100;
    const rhs = 50 * P;
    // B1 (BUG_MODE): '<' instead of '<=' turns exactly 50% into ALERT.
    const warn = bugMode ? lhs < rhs : lhs <= rhs;
    hits.push(
      warn
        ? { rule: 'R3', status: 'WARN', reason: `NV*100=${lhs} <= 50*P=${rhs}` }
        : { rule: 'R3', status: 'ALERT', reason: `NV*100=${lhs} > 50*P=${rhs}` },
    );
  }

  if (P === 0 || P >= 16) hits.push({ rule: 'R4', status: 'INVALID', reason: `P=${P} (0 or >= 16)` });

  let status = 'OK';
  for (const h of hits) status = worst(status, h.status); // G7
  return { status, hits, counts: { P, NH, NM, NV } };
}

export function computeStatus(counts, opts = {}) {
  return explain(counts, opts).status;
}

/** Valid model answer: four integers in 0..999. */
export function isValidAnswer(a) {
  if (!a || typeof a !== 'object') return false;
  return ['P', 'NH', 'NM', 'NV'].every((k) => Number.isInteger(a[k]) && a[k] >= 0 && a[k] <= 999);
}

/**
 * G9: ok / (ok+warn+alert) * 100, half-up to one decimal, integer math.
 * Returns tenths of a percent (0..1000) or null when the denominator is 0.
 */
export function computeOkRate({ ok, warn, alert }) {
  const den = ok + warn + alert;
  if (den === 0) return null;
  // round_half_up(ok * 1000 / den) == floor((2 * ok * 1000 + den) / (2 * den))
  return Math.floor((2 * ok * 1000 + den) / (2 * den));
}

export function formatOkRate(tenths) {
  if (tenths === null || tenths === undefined) return 'NA';
  return `${Math.floor(tenths / 10)}.${tenths % 10}`;
}

/** G10: rate (already rounded, tenths) < 90.0 is red. NA is never red. */
export function isRed(tenths) {
  return tenths !== null && tenths !== undefined && tenths < RED_THRESHOLD_TENTHS;
}

/** G6: Retry-After seconds for a rejected normal batch. */
export function retryAfterSeconds(pending, n) {
  const over = pending + n - QUEUE_CEILING;
  if (over <= 0) return 0;
  return Math.max(60, Math.ceil(over / 8) * 60);
}

/** G8: characters counted as Unicode code points after trimming. */
export function reasonLength(reason) {
  return Array.from(String(reason ?? '').trim()).length;
}

export function isReasonValid(reason) {
  return reasonLength(reason) >= MIN_REASON_CHARS;
}

/** G2: allowed image type by extension and magic bytes. Returns 'jpg' | 'png' | null. */
export function detectImageKind(name, bytes) {
  const lower = String(name).toLowerCase();
  const ext = lower.endsWith('.png') ? 'png' : lower.endsWith('.jpg') || lower.endsWith('.jpeg') ? 'jpg' : null;
  if (!ext || !bytes || bytes.length < 4) return null;
  const isJpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (ext === 'jpg' && isJpg) return 'jpg';
  if (ext === 'png' && isPng) return 'png';
  return null;
}

/** Mock filename convention: p<P>_nh<NH>_nm<NM>_nv<NV>[_anything]. Default p3_nh0_nm0_nv0. */
export function parseMockName(fileName) {
  const base = String(fileName).split(/[\\/]/).pop();
  const m = /^p(\d{1,3})_nh(\d{1,3})_nm(\d{1,3})_nv(\d{1,3})(?!\d)/i.exec(base);
  if (!m) return { P: 3, NH: 0, NM: 0, NV: 0 };
  return { P: +m[1], NH: +m[2], NM: +m[3], NV: +m[4] };
}
