import pg from 'pg';
import dns from 'node:dns/promises';
import { getConfig } from './config.js';
import { hashPassword } from './password.js';

const g = globalThis;

export function pool() {
  if (!g.__sgPool) {
    g.__sgPool = new pg.Pool({ connectionString: getConfig().databaseUrl, max: 20 });
    g.__sgPool.on('error', (e) => console.error('[db] pool error', e.message));
  }
  return g.__sgPool;
}

export function query(text, params) {
  return pool().query(text, params);
}

export async function tx(fn) {
  const c = await pool().connect();
  try {
    await c.query('BEGIN');
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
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

const DDL = `
CREATE TABLE IF NOT EXISTS users (
  username text PRIMARY KEY,
  password_hash text NOT NULL,
  role text NOT NULL,
  unit text
);
CREATE TABLE IF NOT EXISTS batches (
  id uuid PRIMARY KEY,
  submitted_by text NOT NULL REFERENCES users(username),
  unit text NOT NULL,
  urgent boolean NOT NULL,
  size int NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY,
  batch_id uuid NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  item_no int NOT NULL,
  file_name text NOT NULL,
  unit text NOT NULL,
  urgent boolean NOT NULL,
  state text NOT NULL DEFAULT 'QUEUED',
  original_status text,
  status text,
  seq int,
  attempts int NOT NULL DEFAULT 0,
  upstream text,
  request_id text,
  model_result jsonb,
  image bytea,
  created_at timestamptz NOT NULL DEFAULT now(),
  processing_since timestamptz,
  finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS items_pick_idx ON items (state, urgent, created_at, item_no);
CREATE INDEX IF NOT EXISTS items_unit_idx ON items (unit, created_at);
CREATE TABLE IF NOT EXISTS item_attempts (
  id bigserial PRIMARY KEY,
  item_id uuid NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  attempt_no int NOT NULL,
  http_status int,
  upstream text,
  request_id text,
  latency_ms int,
  error text,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS attempts_upstream_idx ON item_attempts (upstream);
CREATE TABLE IF NOT EXISTS upstream_events (
  id bigserial PRIMARY KEY,
  upstream text NOT NULL,
  ok boolean NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS upstream_events_idx ON upstream_events (upstream, id);
CREATE TABLE IF NOT EXISTS overrides (
  id bigserial PRIMARY KEY,
  item_id uuid NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  old_status text NOT NULL,
  new_status text NOT NULL,
  reason text NOT NULL,
  by_user text NOT NULL REFERENCES users(username),
  at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS dispatch_state (
  id int PRIMARY KEY,
  urgent_streak int NOT NULL DEFAULT 0,
  last_seq int NOT NULL DEFAULT 0,
  paused boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS upstreams (
  addr text PRIMARY KEY,
  host text
);
`;

const SEED_USERS = [
  ['staff1', 'staff', 'U1'],
  ['staff2', 'staff', 'U2'],
  ['reviewer1', 'reviewer', null],
  ['admin1', 'admin', null],
];

async function initSchema() {
  const cfg = getConfig();
  let lastErr;
  for (let i = 0; i < 90; i += 1) {
    try {
      await pool().query('SELECT 1');
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  if (lastErr) throw lastErr;

  await tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(40)');
    await c.query(DDL);
    await c.query('INSERT INTO dispatch_state (id) VALUES (1) ON CONFLICT DO NOTHING');
    if (cfg.seedPassword) {
      for (const [username, role, unit] of SEED_USERS) {
        await c.query(
          `INSERT INTO users (username, password_hash, role, unit) VALUES ($1,$2,$3,$4)
           ON CONFLICT (username) DO UPDATE SET role = EXCLUDED.role, unit = EXCLUDED.unit`,
          [username, hashPassword(cfg.seedPassword), role, unit],
        );
      }
    } else {
      console.warn('[db] no seed password (AI_MODE != mock and SEED_PASSWORD unset): users not seeded');
    }
  });
  await refreshKnownUpstreams().catch(() => {});
}

export function ensureSchema() {
  if (!g.__sgSchema) {
    g.__sgSchema = initSchema().catch((e) => {
      g.__sgSchema = null;
      throw e;
    });
  }
  return g.__sgSchema;
}

/** Resolve KNOWN_UPSTREAMS (host:port) into the addr strings NGINX reports in X-Upstream. */
export async function refreshKnownUpstreams() {
  for (const entry of getConfig().knownUpstreams) {
    const idx = entry.lastIndexOf(':');
    const host = idx > 0 ? entry.slice(0, idx) : entry;
    const port = idx > 0 ? entry.slice(idx + 1) : '80';
    let addrs = [];
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
      addrs = [`${host}:${port}`];
    } else {
      try {
        const rs = await dns.lookup(host, { all: true, family: 4 });
        addrs = rs.map((r) => `${r.address}:${port}`);
      } catch {
        continue; // stopped container: keep what we already know
      }
    }
    if (addrs.length === 0) continue;
    for (const a of addrs) {
      await query('INSERT INTO upstreams (addr, host) VALUES ($1,$2) ON CONFLICT (addr) DO UPDATE SET host = EXCLUDED.host', [a, entry]);
    }
    await query('DELETE FROM upstreams WHERE host = $1 AND NOT (addr = ANY($2))', [entry, addrs]);
  }
}
