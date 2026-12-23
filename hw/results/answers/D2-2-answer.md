# D2-2 · คำตอบของ AI

> ไฟล์นี้เป็นสำเนาของ `D1-2` (พรอมต์/คำตอบชุดเดียวกัน ใช้กับหลายขั้น: D1, D2, D4, D5)

- ขั้น: D1, D2, D4, D5
- ผู้ตอบ: Claude Code subagent general-purpose (claude-sonnet-5-5)
- พรอมต์ที่ตอบ: [D2-2-prompt.md](D2-2-prompt.md)
- ข้อความด้านล่างคือคำตอบ/รายงานฉบับสุดท้ายของ AI ตรงตัว (ปกปิดเฉพาะ nonce)
- ไฟล์ที่ส่งมอบ (อยู่ที่อื่นใน repo): `../../test/CHARTERS.md` · `../../test/EXPLORATION.md` · `../../test/TEST-PLAN.md` · `../../test/e2e/` · `../../test/TEST-REPORT.md` · `../../test/BUG-HUNT.md`

---

## Verification phase (D1, D2, D4, D5) for Track A · SiteGate: done except D3

My stack `sg40a` is down, its volumes are removed, and I deleted the copied `.env`. I committed and pushed nothing, and I never wrote to `cwn-id40-track-b`. I did not edit the web source. The containers still running (`voc40b-*`, `sg40a-gpu-lintest`) are not mine, so I left them.

### Files (all under `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\hw\`)
- **D1:** `test/CHARTERS.md` has 5 charters, CH-1 to CH-5. `test/EXPLORATION.md` holds notes from a real Playwright session in the container, using `test/e2e/explore/explore.mjs`. It lists 60 observations, 6 spec gaps (O-1 to O-6) and 0 clear web bugs. Screenshots are in `test/evidence/explore/`.
- **D2:** `test/TEST-PLAN.md` has 107 automated TCs plus 4 outside the suite (TC-MAN-1 to 3, TC-BUG-1). It includes the FR/BR/V → TC mapping tables, all 18 minimum cases from §9, and numeric Exit Criteria E1–E10.
- **D4:**
  - `test/e2e/` holds `Dockerfile`, `package.json`, `playwright.config.ts`, `lib/`, `tests/` (7 spec files, one `test()` per TC), `scripts/` and `run.sh`.
  - `app/docker-compose.e2e.yml` adds the `e2e` service.
  - `test/TEST-REPORT.md` is the report. `test/evidence/normal-run/` keeps the raw results and summary.
- **D5:** `test/BUG-HUNT.md`, `test/evidence/bughunt/` (screenshots, GIFs of the failed TCs, `probe.txt`, results JSON), and `test/e2e/explore/probe-bughunt.mjs`.

**One command to run everything:** `bash hw/test/e2e/run.sh` (add `bughunt` for D5). It runs the main phase, then stops `mock-ai-1` for the failover phase, then builds the GIFs.

### Results
- **Normal run (`BUG_MODE=0`):** the final run passed 107/107. All 78 Must and 29 Should TCs passed.
- **30-item batch:** finished in 3.6 s, against the 60 s limit.
- **GIFs:** 107 files in `hw/evidence/gif/`, 7.6 MiB total, largest 337 KiB.
- **Defects:** 0 in the web app, 0 in the plan. I fixed 5 script defects (S-1 to S-5), listed in `TEST-REPORT.md`:
  - S-1: Playwright's multipart upload cannot repeat the `files` field, so I switched to `fetch` with `FormData`.
  - S-2: TC-G6-6 logged in as `staff1`, who only sees unit U1, so I switched it to `reviewer1`.
  - S-3: Playwright clears its output directory each run, which wiped the main-phase videos before GIF conversion.
  - S-4: TC-FO-2 failed once with `net::ERR_ABORTED` on the first page load. I did not find the cause and added a one-retry guard. It passed in the final run, but I did not re-run to prove it is stable, so Exit E9 (no flaky TCs) is not confirmed.
  - S-5: GIFs of API-only TCs were blank, so I added an evidence overlay.
- **Bug hunt (`BUG_MODE=1`):** 96 passed, 11 failed. I detected 3 of 3 seeded bugs, with no false positives. B2 and B3 were found blind.
  - **B1, R3 at exactly 50%:** found via TC-R3-2.
  - **B2, G3 urgent batch of 5 rejected:** found via TC-G3-2.
  - **B3, G6 rejects at P+n=200:** found via TC-G6-2.
  - TC-G4-1/2/4 and TC-G6-3/5/6/7/8 failed in setup as side effects of B2 and B3. A black-box probe showed G4 ordering itself is correct.
  - I appended the score to `docs/BUGS-SECRET.md` and `BUG-HUNT.md` after opening it.
- **Blindness was not clean for B1.** Earlier I ran a `grep` on `rules-explain.test.mjs`, which printed a test name saying `BUG_MODE flips only R3 at exactly 50% (B1)`. That hinted at B1 before the hunt. TC-R3-2 would have failed anyway, since it is a required boundary case, but I disclosed this in `BUG-HUNT.md` and the `BUGS-SECRET.md` note.

### Not done
- **D3:** `PLAN-REVIEW.md` is not created, because it needs a different vendor's CLI.
- **Manual cases not run:** TC-MAN-1 (60 s upstream timeout), TC-MAN-2 (restart recovery, NFR-09) and TC-MAN-3 (NGINX Bearer-key check). Exit E6 is therefore partial.
- **G10 at 89.9 and 90.1:** checked only by the existing unit tests. At E2E level I used 88.9, 89.0, 90.0 and 90.9.
- **Build stamp:** the web app shows `nogit` as the commit because the repo has no commits yet.
- **Browsers:** Chromium only.
