import { query } from './db.js';
import { UNITS, TZ } from './config.js';
import { computeOkRate, formatOkRate, isRed } from './rules.js';

export function todayBangkok(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function itemToView(r) {
  return {
    id: r.id,
    item: r.file_name,
    unit: r.unit,
    urgent: r.urgent,
    status: r.state === 'DONE' || r.state === 'ERROR' ? r.status : r.state,
    state: r.state,
    original_status: r.state === 'DONE' || r.state === 'ERROR' ? r.original_status : null,
    seq: r.seq,
    attempts: r.attempts,
    upstream: r.upstream,
    request_id: r.request_id,
    created_at: r.created_at,
    batch_id: r.batch_id,
  };
}

/** Items visible to the user, newest first, all in one list (no pagination). */
export async function listResults(user) {
  const params = [];
  let where = '';
  if (user.role === 'staff') {
    where = 'WHERE unit = $1';
    params.push(user.unit);
  }
  const { rows } = await query(
    `SELECT id, batch_id, file_name, unit, urgent, state, status, original_status, seq, attempts, upstream, request_id, created_at
     FROM items ${where} ORDER BY created_at DESC, item_no DESC LIMIT 20000`,
    params,
  );
  return rows.map(itemToView);
}

/** Daily report rows, one per unit (G9, G10). */
export async function dailyReport(date) {
  const { rows } = await query(
    `SELECT unit, status, count(*)::int AS n FROM items
     WHERE state IN ('DONE','ERROR') AND (created_at AT TIME ZONE '${TZ}')::date = $1::date
     GROUP BY unit, status`,
    [date],
  );
  return UNITS.map((unit) => {
    const c = { OK: 0, WARN: 0, ALERT: 0, INVALID: 0, ERROR: 0 };
    for (const r of rows) if (r.unit === unit && r.status in c) c[r.status] = r.n;
    const tenths = computeOkRate({ ok: c.OK, warn: c.WARN, alert: c.ALERT });
    return {
      date,
      unit,
      total: c.OK + c.WARN + c.ALERT + c.INVALID + c.ERROR,
      ok: c.OK,
      warn: c.WARN,
      alert: c.ALERT,
      invalid: c.INVALID,
      error: c.ERROR,
      ok_rate: formatOkRate(tenths),
      red: isRed(tenths),
    };
  });
}

/** Normal items waiting or in flight (the same P that G6 counts). */
export async function pendingNormal() {
  const { rows } = await query(`SELECT count(*)::int AS n FROM items WHERE NOT urgent AND state IN ('QUEUED','PROCESSING')`);
  return rows[0].n;
}

/** Upstream table for /telemetry. See DESIGN.md section 8.4 for the down rule. */
export async function upstreamRows(now = Date.now()) {
  const [known, counts, events] = await Promise.all([
    query('SELECT addr FROM upstreams'),
    query('SELECT upstream, count(*)::int AS n FROM item_attempts WHERE upstream IS NOT NULL GROUP BY upstream'),
    query(
      `SELECT DISTINCT ON (upstream) upstream, ok AS last_ok_flag FROM upstream_events ORDER BY upstream, id DESC`,
    ),
  ]);
  const lastOk = await query(`SELECT upstream, max(at) AS at FROM upstream_events WHERE ok GROUP BY upstream`);

  const addrs = new Set(known.rows.map((r) => r.addr));
  for (const r of counts.rows) addrs.add(r.upstream);
  for (const r of events.rows) addrs.add(r.upstream);

  const countBy = new Map(counts.rows.map((r) => [r.upstream, r.n]));
  const lastFlag = new Map(events.rows.map((r) => [r.upstream, r.last_ok_flag]));
  const lastOkAt = new Map(lastOk.rows.map((r) => [r.upstream, new Date(r.at).getTime()]));
  const recent = (a) => lastOkAt.has(a) && now - lastOkAt.get(a) <= 30000;

  return [...addrs].sort().map((addr) => {
    const othersAnswered = [...addrs].some((o) => o !== addr && recent(o));
    const down = lastFlag.get(addr) === false || (othersAnswered && !recent(addr));
    return { upstream: addr, state: down ? 'down' : 'up', count: countBy.get(addr) || 0 };
  });
}
