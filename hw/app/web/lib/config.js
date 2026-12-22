// Single place that reads environment variables (including BUG_MODE).
// Read lazily so values are never frozen at build time.

export function getConfig() {
  const env = process.env;
  return {
    studentTag: env.STUDENT_TAG || 'hw-40a-jfk4by',
    aiMode: env.AI_MODE || 'mock',
    aiBaseUrl: (env.AI_BASE_URL || 'http://nginx:8080').replace(/\/+$/, ''),
    aiApiKey: env.AI_API_KEY || '',
    enableTestApi: env.ENABLE_TEST_API === '1',
    testKey: env.TEST_KEY || '',
    // The only place BUG_MODE is read (see docs/BUGS-SECRET.md).
    bugMode: env.BUG_MODE === '1',
    databaseUrl: env.DATABASE_URL || 'postgres://sitegate:sitegate@db:5432/sitegate',
    sessionSecret: env.SESSION_SECRET || 'dev-session-secret-change-me',
    seedPassword: env.SEED_PASSWORD || ((env.AI_MODE || 'mock') === 'mock' ? 'Hw-test-pass' : ''),
    dispatchConcurrency: Math.max(1, parseInt(env.DISPATCH_CONCURRENCY || '6', 10) || 6),
    requestTimeoutMs: parseInt(env.AI_TIMEOUT_MS || '60000', 10) || 60000,
    sweepAfterSec: parseInt(env.SWEEP_AFTER_SEC || '90', 10) || 90,
    knownUpstreams: (env.KNOWN_UPSTREAMS || '').split(',').map((s) => s.trim()).filter(Boolean),
    instanceId: env.VAST_INSTANCE_ID || '',
    gitCommitEnv: env.GIT_COMMIT || '',
  };
}

export const UNITS = ['U1', 'U2'];
export const TZ = 'Asia/Bangkok';
