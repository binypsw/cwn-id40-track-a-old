import { defineConfig } from '@playwright/test';

// One worker: the app under test is one stateful stack and every TC resets it.
// PW_PHASE=main      -> everything except @failover
// PW_PHASE=failover  -> only @failover (run.sh stops mock-ai-1 before this phase)
const phase = process.env.PW_PHASE || 'main';

export default defineConfig({
  testDir: './tests',
  outputDir: `./out/artifacts-${phase}`,
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  grep: phase === 'failover' ? /@failover/ : undefined,
  grepInvert: phase === 'failover' ? undefined : /@failover/,
  reporter: [
    ['list'],
    ['json', { outputFile: process.env.RESULTS_JSON || './out/results.json' }],
  ],
  use: {
    baseURL: process.env.BASE_URL || 'http://host.docker.internal:3440',
    viewport: { width: 1000, height: 625 },
    video: { mode: 'on', size: { width: 800, height: 500 } },
    screenshot: 'only-on-failure',
    trace: 'off',
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
    actionTimeout: 15_000,
  },
});
