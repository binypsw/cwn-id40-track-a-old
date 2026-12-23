# Test Report · SiteGate (แทร็ก A · ข้อ 7) · ระยะ D4

> **อัปเดต 2026-12-23 (รัน rev.2):** รันชุด **124 TC (แผน rev 2)** บน `BUG_MODE=0` ครบแล้ว: **TOTAL 124 · PASS 124 · FAIL 0** (main 123 + failover 1; ไฟล์ `e2e/out/summary-main.tsv`, `evidence/normal-run/run-rev2-main.log`; NFR-06 เริ่มระบบ 13 วินาที) · ตารางรายข้อใน §2 ด้านล่างและตัวเลข 107 ที่ยังเหลือในรายงานฉบับนี้เป็นของรอบ rev.1 (ยังไม่ได้เขียนตารางรายข้อ rev.2 ใหม่) ส่วนผลรายข้อ rev.2 ดู `e2e/out/summary-main.tsv`

tag `hw-40a-jfk4by` · แผน: [TEST-PLAN.md](TEST-PLAN.md) · สคริปต์: [`e2e/`](e2e/) · คำสั่งเดียว: `bash hw/test/e2e/run.sh`

## 1. สรุปผล

| รายการ | ค่า |
|---|---|
| เว็บ | โหมด mock `BUG_MODE=0` · stack `sg40a` พอร์ต 3440 · Docker Desktop |
| เครื่องมือ | Playwright 1.49.1 + Chromium ใน container `sg40a-e2e` (ฐาน `mcr.microsoft.com/playwright:v1.49.1-jammy`) |
| TC อัตโนมัติที่รัน | **124** (TOTAL 124 PASS 124 FAIL 0 · รัน rev.2 2026-12-23) · [rev.1: 107/107] |
| ผ่าน / ไม่ผ่าน | **124 / 0** |
| GIF หลักฐาน | **124** ไฟล์ · รวม 9.1 MiB (rev.1: 107 ไฟล์ 7.6 MiB) (`hw/evidence/gif/TC-<id>.gif`) |
| ชุด 30 รายการ (TC-G1-3, NFR-05) | TC-G1-3 wall time 3.6 s |

TC นอกชุดอัตโนมัติ (TC-MAN-1…3, TC-BUG-1) **ไม่ได้รันในรายงานนี้** — TC-BUG-1 ทำในขั้น D5 (`BUG-HUNT.md`) · TC-MAN-* ยังไม่ได้ทำ

## 2. ผลรายข้อ

| TC | ผล | วินาที | GIF | หัวข้อ |
|---|---|---|---|---|
| TC-AUTH-1 | ✅ PASS | 5.6 | [129 KiB](../evidence/gif/TC-AUTH-1.gif) | four accounts can log in (FR-01, V1) |
| TC-AUTH-2 | ✅ PASS | 2.0 | [35 KiB](../evidence/gif/TC-AUTH-2.gif) | wrong password is rejected with login-error (FR-01) |
| TC-AUTH-3 | ✅ PASS | 0.7 | [26 KiB](../evidence/gif/TC-AUTH-3.gif) | unknown user and empty credentials are rejected (FR-01) |
| TC-AUTH-4 | ✅ PASS | 1.0 | [54 KiB](../evidence/gif/TC-AUTH-4.gif) | logout ends the session (FR-01, FR-02) |
| TC-HEALTH-1 | ✅ PASS | 0.3 | [4 KiB](../evidence/gif/TC-HEALTH-1.gif) | /api/health answers 200 {"status":"ok"} (FR-18, NFR-06) |
| TC-STAMP-1 | ✅ PASS | 1.6 | [87 KiB](../evidence/gif/TC-STAMP-1.gif) | build-stamp on every page: tag, mode, commit, UTC time (FR-16) |
| TC-API-1 | ✅ PASS | 3.4 | [60 KiB](../evidence/gif/TC-API-1.gif) | test API needs X-Test-Key (FR-17) |
| TC-API-2 | ✅ PASS | 1.9 | [44 KiB](../evidence/gif/TC-API-2.gif) | reset clears items and restarts seq at 1; users survive (FR-17) |
| TC-OK-1 | ✅ PASS | 3.4 | [80 KiB](../evidence/gif/TC-OK-1.gif) | an ordinary item gets OK (V1, FR-10) |
| TC-R1-1 | ✅ PASS | 4.0 | [83 KiB](../evidence/gif/TC-R1-1.gif) | R1 NH=0 -> OK |
| TC-R1-2 | ✅ PASS | 2.3 | [63 KiB](../evidence/gif/TC-R1-2.gif) | R1 NH=1 -> ALERT |
| TC-R1-3 | ✅ PASS | 2.7 | [64 KiB](../evidence/gif/TC-R1-3.gif) | R1 NH=2 -> ALERT |
| TC-R2-1 | ✅ PASS | 2.7 | [81 KiB](../evidence/gif/TC-R2-1.gif) | R2 NM=0 -> OK |
| TC-R2-2 | ✅ PASS | 2.6 | [78 KiB](../evidence/gif/TC-R2-2.gif) | R2 NM=1 -> WARN |
| TC-R2-3 | ✅ PASS | 2.9 | [67 KiB](../evidence/gif/TC-R2-3.gif) | R2 NM=2 -> ALERT |
| TC-R2-4 | ✅ PASS | 2.8 | [53 KiB](../evidence/gif/TC-R2-4.gif) | R2 NM=3 -> ALERT |
| TC-R3-1 | ✅ PASS | 3.0 | [63 KiB](../evidence/gif/TC-R3-1.gif) | R3 P=4 NV=1 (25%) -> WARN |
| TC-R3-2 | ✅ PASS | 2.6 | [66 KiB](../evidence/gif/TC-R3-2.gif) | R3 P=4 NV=2 (50% exactly) -> WARN |
| TC-R3-3 | ✅ PASS | 3.4 | [66 KiB](../evidence/gif/TC-R3-3.gif) | R3 P=4 NV=3 (75%) -> ALERT |
| TC-R3-4 | ✅ PASS | 2.5 | [55 KiB](../evidence/gif/TC-R3-4.gif) | R3 P=3 NV=1 (33%) -> WARN |
| TC-R3-5 | ✅ PASS | 2.5 | [64 KiB](../evidence/gif/TC-R3-5.gif) | R3 P=3 NV=2 (66%) -> ALERT |
| TC-R3-6 | ✅ PASS | 2.8 | [75 KiB](../evidence/gif/TC-R3-6.gif) | R3 P=1 NV=1 (100%) -> ALERT |
| TC-R4-1 | ✅ PASS | 3.7 | [81 KiB](../evidence/gif/TC-R4-1.gif) | R4 P=0 -> INVALID |
| TC-R4-2 | ✅ PASS | 3.0 | [70 KiB](../evidence/gif/TC-R4-2.gif) | R4 P=1 -> OK |
| TC-R4-3 | ✅ PASS | 2.2 | [77 KiB](../evidence/gif/TC-R4-3.gif) | R4 P=2 -> OK |
| TC-R4-4 | ✅ PASS | 2.5 | [72 KiB](../evidence/gif/TC-R4-4.gif) | R4 P=15 -> OK |
| TC-R4-5 | ✅ PASS | 4.2 | [76 KiB](../evidence/gif/TC-R4-5.gif) | R4 P=16 -> INVALID |
| TC-R4-6 | ✅ PASS | 2.4 | [57 KiB](../evidence/gif/TC-R4-6.gif) | R4 P=17 -> INVALID |
| TC-PRI-1 | ✅ PASS | 3.1 | [75 KiB](../evidence/gif/TC-PRI-1.gif) | G7 INVALID beats ALERT |
| TC-PRI-2 | ✅ PASS | 2.2 | [60 KiB](../evidence/gif/TC-PRI-2.gif) | G7 ALERT beats WARN |
| TC-PRI-3 | ✅ PASS | 2.3 | [81 KiB](../evidence/gif/TC-PRI-3.gif) | G7 P=0 beats NH |
| TC-MOCK-1 | ✅ PASS | 3.9 | [89 KiB](../evidence/gif/TC-MOCK-1.gif) | mock: malformed file name -> p3_nh0_nm0_nv0 -> OK |
| TC-MOCK-2 | ✅ PASS | 2.5 | [83 KiB](../evidence/gif/TC-MOCK-2.gif) | mock: suffix after the pattern is ignored (NM=1 WARN, NV 4/6 ALERT) |
| TC-MOCK-3 | ✅ PASS | 2.4 | [70 KiB](../evidence/gif/TC-MOCK-3.gif) | a PNG upload is classified the same way (G2, FR-19) |
| TC-G1-1 | ✅ PASS | 2.0 | [64 KiB](../evidence/gif/TC-G1-1.gif) | empty batch (0 files) is rejected (G1, FR-04) |
| TC-G1-2 | ✅ PASS | 2.3 | [77 KiB](../evidence/gif/TC-G1-2.gif) | batch of 1 is accepted (G1, FR-03) |
| TC-G1-3 | ✅ PASS | 5.4 | [157 KiB](../evidence/gif/TC-G1-3.gif) | batch of 30 is accepted and finishes < 60 s (G1, NFR-05, V1) |
| TC-G1-4 | ✅ PASS | 2.0 | [64 KiB](../evidence/gif/TC-G1-4.gif) | batch of 31 is rejected as a whole (G1, FR-04) |
| TC-G2-1 | ✅ PASS | 6.6 | [113 KiB](../evidence/gif/TC-G2-1.gif) | image of exactly 5 MiB is accepted (G2) |
| TC-G2-2 | ✅ PASS | 6.5 | [138 KiB](../evidence/gif/TC-G2-2.gif) | image of 5 MiB - 1 byte is accepted (G2) |
| TC-G2-3 | ✅ PASS | 4.8 | [89 KiB](../evidence/gif/TC-G2-3.gif) | image of 5 MiB + 1 byte is rejected (G2) |
| TC-G2-4 | ✅ PASS | 2.0 | [54 KiB](../evidence/gif/TC-G2-4.gif) | one .gif among 5 good files rejects the whole batch (G2, FR-04) |
| TC-G2-5 | ✅ PASS | 2.2 | [61 KiB](../evidence/gif/TC-G2-5.gif) | a .png image is accepted (G2) |
| TC-G2-6 | ✅ PASS | 2.5 | [55 KiB](../evidence/gif/TC-G2-6.gif) | a .jpg name with GIF bytes is rejected (G2 magic bytes) |
| TC-G2-7 | ✅ PASS | 5.4 | [76 KiB](../evidence/gif/TC-G2-7.gif) | one oversized file among good ones rejects the whole batch (G2) |
| TC-G3-1 | ✅ PASS | 4.5 | [99 KiB](../evidence/gif/TC-G3-1.gif) | urgent batch of 4 is accepted, data-urgent=true (G3) |
| TC-G3-2 | ✅ PASS | 4.2 | [90 KiB](../evidence/gif/TC-G3-2.gif) | urgent batch of 5 is accepted (G3) |
| TC-G3-3 | ✅ PASS | 2.2 | [74 KiB](../evidence/gif/TC-G3-3.gif) | urgent batch of 6 is rejected as a whole (G3) |
| TC-G3-4 | ✅ PASS | 4.3 | [118 KiB](../evidence/gif/TC-G3-4.gif) | normal batch of 6 is accepted, data-urgent=false (G3) |
| TC-STORE-1 | ✅ PASS | 3.8 | [81 KiB](../evidence/gif/TC-STORE-1.gif) | accepted items are stored QUEUED with unit/urgent, no seq until picked (FR-06, FR-07) |
| TC-G4-1 | ✅ PASS | 4.1 | [94 KiB](../evidence/gif/TC-G4-1.gif) | paused: 10 normal + 5 + 5 urgent, then resume: <=4 urgent in a row, all urgent before 3rd normal (G4, V9) |
| TC-G4-2 | ✅ PASS | 2.4 | [65 KiB](../evidence/gif/TC-G4-2.gif) | 4 urgent in a row while normal waits -> next must be normal (G4) |
| TC-G4-3 | ✅ PASS | 2.8 | [55 KiB](../evidence/gif/TC-G4-3.gif) | 3 urgent in a row with normal waiting -> next may be urgent (G4) |
| TC-G4-4 | ✅ PASS | 2.4 | [55 KiB](../evidence/gif/TC-G4-4.gif) | no normal waiting: urgent items may follow each other without limit (G4) |
| TC-G4-5 | ✅ PASS | 2.5 | [56 KiB](../evidence/gif/TC-G4-5.gif) | same group is picked in received order (G4) |
| TC-G4-6 | ✅ PASS | 4.6 | [110 KiB](../evidence/gif/TC-G4-6.gif) | seq starts at 1, +1 each, no gaps or duplicates; reset restarts at 1 (FR-07, FR-17) |
| TC-G5-1 | ✅ PASS | 2.1 | [49 KiB](../evidence/gif/TC-G5-1.gif) | fail2: two failures then success -> normal result, attempts=3 (G5, V10) |
| TC-G5-2 | ✅ PASS | 6.8 | [92 KiB](../evidence/gif/TC-G5-2.gif) | poison: 3 failures -> ERROR, attempts stays 3, no 4th try (G5, V10) |
| TC-G5-3 | ✅ PASS | 2.7 | [56 KiB](../evidence/gif/TC-G5-3.gif) | a poison item does not drag the rest of its batch down (G5, V10) |
| TC-G5-4 | ✅ PASS | 7.1 | [164 KiB](../evidence/gif/TC-G5-4.gif) | an ERROR item can be submitted again as a new item (FR-20) |
| TC-G6-1 | ✅ PASS | 3.5 | [45 KiB](../evidence/gif/TC-G6-1.gif) | P+n = 199 is accepted (G6, FR-05) |
| TC-G6-2 | ✅ PASS | 3.3 | [45 KiB](../evidence/gif/TC-G6-2.gif) | P+n = 200 is accepted (G6) |
| TC-G6-3 | ✅ PASS | 3.3 | [49 KiB](../evidence/gif/TC-G6-3.gif) | P+n = 201 -> 429 with Retry-After: 60, nothing stored (G6) |
| TC-G6-4 | ✅ PASS | 3.2 | [43 KiB](../evidence/gif/TC-G6-4.gif) | P=180, n=30 (210) -> 429 Retry-After: 120 (G6) |
| TC-G6-5 | ✅ PASS | 4.4 | [42 KiB](../evidence/gif/TC-G6-5.gif) | urgent batch is accepted even at P=200 (G6, G3) |
| TC-G6-6 | ✅ PASS | 4.0 | [52 KiB](../evidence/gif/TC-G6-6.gif) | pending urgent items are not counted in P: normal 1 at P=200 is still 429 (G6) |
| TC-G6-7 | ✅ PASS | 5.1 | [27 KiB](../evidence/gif/TC-G6-7.gif) | Retry-After formula: P+n=208 -> 60, 209 -> 120 (G6) |
| TC-G6-8 | ✅ PASS | 11.3 | [300 KiB](../evidence/gif/TC-G6-8.gif) | after the queue drains, normal batches are accepted again (G6, FR-05) |
| TC-TEL-1 | ✅ PASS | 2.8 | [44 KiB](../evidence/gif/TC-TEL-1.gif) | telemetry-pending counts only normal QUEUED+PROCESSING items; admin only (FR-15) |
| TC-RES-1 | ✅ PASS | 15.4 | [247 KiB](../evidence/gif/TC-RES-1.gif) | /results lists >= 300 rows on one page, newest on top (FR-11) |
| TC-RES-2 | ✅ PASS | 3.7 | [62 KiB](../evidence/gif/TC-RES-2.gif) | a later batch appears above an earlier one (FR-11) |
| TC-G8-1 | ✅ PASS | 2.7 | [62 KiB](../evidence/gif/TC-G8-1.gif) | reason of 9 characters is rejected, status unchanged (G8, FR-12, V12) |
| TC-G8-2 | ✅ PASS | 2.5 | [72 KiB](../evidence/gif/TC-G8-2.gif) | reason of exactly 10 characters is accepted; original status kept (G8, FR-12) |
| TC-G8-3 | ✅ PASS | 2.0 | [67 KiB](../evidence/gif/TC-G8-3.gif) | reason of 11 characters is accepted (G8) |
| TC-G8-4 | ✅ PASS | 2.1 | [66 KiB](../evidence/gif/TC-G8-4.gif) | Thai reason of 9 code points is rejected (G8 Unicode count) |
| TC-G8-5 | ✅ PASS | 2.6 | [76 KiB](../evidence/gif/TC-G8-5.gif) | Thai reason of 10 code points is accepted (G8 Unicode count) |
| TC-G8-6 | ✅ PASS | 2.7 | [76 KiB](../evidence/gif/TC-G8-6.gif) | 8 characters padded with spaces is rejected: trim before counting (G8) |
| TC-G8-7 | ✅ PASS | 3.0 | [96 KiB](../evidence/gif/TC-G8-7.gif) | two overrides: original_status is still the first model result (G8, FR-12) |
| TC-G8-8 | ✅ PASS | 2.4 | [47 KiB](../evidence/gif/TC-G8-8.gif) | only reviewer may override: staff1, admin1, anonymous get 403/401 and nothing changes (G8, G12, V12) |
| TC-G8-9 | ✅ PASS | 2.3 | [77 KiB](../evidence/gif/TC-G8-9.gif) | override-open is shown on finished items to reviewer, never to staff (G8, G12) |
| TC-G9-1 | ✅ PASS | 1.7 | [90 KiB](../evidence/gif/TC-G9-1.gif) | rate = OK/(OK+WARN+ALERT), INVALID/ERROR in total only: 7 OK 1 WARN 1 ALERT 1 INVALID 1 ERROR -> 77.8 (G9, FR-13) |
| TC-G9-2 | ✅ PASS | 1.8 | [93 KiB](../evidence/gif/TC-G9-2.gif) | only INVALID and ERROR -> ok_rate NA, total 7, not red (G9, G11) |
| TC-G9-3 | ✅ PASS | 2.0 | [68 KiB](../evidence/gif/TC-G9-3.gif) | INVALID and ERROR are not counted: 8 OK 5 INVALID 2 ERROR -> 100.0 (G9) |
| TC-G9-4 | ✅ PASS | 3.6 | [97 KiB](../evidence/gif/TC-G9-4.gif) | report follows overrides: 5 OK 5 ALERT = 50.0 red -> override 4 ALERT to OK -> 90.0 (G9, V13) |
| TC-G9-5 | ✅ PASS | 1.9 | [57 KiB](../evidence/gif/TC-G9-5.gif) | day boundary in Asia/Bangkok: 23:59:59+07 and 00:00:00+07 fall on different days (G9) |
| TC-G9-6 | ✅ PASS | 1.2 | [55 KiB](../evidence/gif/TC-G9-6.gif) | rounding: 1 OK of 3 -> 33.3 (G9) |
| TC-G9-7 | ✅ PASS | 2.1 | [92 KiB](../evidence/gif/TC-G9-7.gif) | half-up rounding: 1 OK of 16 = 6.25 -> 6.3 (G9) |
| TC-G9-8 | ✅ PASS | 1.2 | [54 KiB](../evidence/gif/TC-G9-8.gif) | report-date defaults to today in Asia/Bangkok (FR-13) |
| TC-G9-9 | ✅ PASS | 1.6 | [67 KiB](../evidence/gif/TC-G9-9.gif) | one report-row per unit (U1 and U2), each with its own counts (FR-13) |
| TC-G10-1 | ✅ PASS | 5.4 | [141 KiB](../evidence/gif/TC-G10-1.gif) | rate 89.0 (89 OK + 11 ALERT) is red (G10) |
| TC-G10-2 | ✅ PASS | 1.7 | [62 KiB](../evidence/gif/TC-G10-2.gif) | rate exactly 90.0 (9 OK + 1 ALERT) is NOT red (G10, V13) |
| TC-G10-3 | ✅ PASS | 1.6 | [45 KiB](../evidence/gif/TC-G10-3.gif) | rate above the line 90.9 (10 OK + 1 WARN) is not red (G10) |
| TC-G10-4 | ✅ PASS | 1.3 | [44 KiB](../evidence/gif/TC-G10-4.gif) | rate just below the line 88.9 (8 OK + 1 ALERT) is red (G10) |
| TC-G11-1 | ✅ PASS | 1.3 | [65 KiB](../evidence/gif/TC-G11-1.gif) | CSV export has the exact header columns (G11, FR-14) |
| TC-G11-2 | ✅ PASS | 2.1 | [84 KiB](../evidence/gif/TC-G11-2.gif) | CSV numbers equal the report-row numbers, NA when no denominator (G11, V13) |
| TC-G11-3 | ✅ PASS | 3.2 | [44 KiB](../evidence/gif/TC-G11-3.gif) | CSV endpoint is reviewer-only (G11, G12) |
| TC-G12-1 | ✅ PASS | 1.5 | [40 KiB](../evidence/gif/TC-G12-1.gif) | staff2 does not see U1 items in /results (G12, NFR-12, V14) |
| TC-G12-2 | ✅ PASS | 3.5 | [17 KiB](../evidence/gif/TC-G12-2.gif) | staff1 sees only U1 through the API as well (G12, NFR-12) |
| TC-G12-3 | ✅ PASS | 0.9 | [46 KiB](../evidence/gif/TC-G12-3.gif) | admin1 cannot use /submit /results /report and cannot submit (G12, V14) |
| TC-G12-4 | ✅ PASS | 0.7 | [43 KiB](../evidence/gif/TC-G12-4.gif) | staff1 cannot open /telemetry or /report (G12, V14) |
| TC-G12-5 | ✅ PASS | 1.4 | [72 KiB](../evidence/gif/TC-G12-5.gif) | reviewer1 sees U1 and U2 rows with override-open (G12) |
| TC-G12-6 | ✅ PASS | 0.8 | [29 KiB](../evidence/gif/TC-G12-6.gif) | reviewer1 cannot submit work (G12, FR-03) |
| TC-G12-7 | ✅ PASS | 0.5 | [18 KiB](../evidence/gif/TC-G12-7.gif) | anonymous visitors are sent to /login and get 401 from the API (G12, FR-02) |
| TC-G12-8 | ✅ PASS | 0.6 | [30 KiB](../evidence/gif/TC-G12-8.gif) | admin1 sees /telemetry (FR-15, G12) |
| TC-FO-1 | ✅ PASS | 2.2 | [28 KiB](../evidence/gif/TC-FO-1.gif) | 30 items use both upstreams: 2 upstream-rows with count>0, 2 addresses in nginx log (V15, FR-08, FR-15) |
| TC-NFR8-1 | ✅ PASS | 1.8 | [51 KiB](../evidence/gif/TC-NFR8-1.gif) | every request_id shown in results appears exactly once in nginx_access.log (NFR-08, FR-08) |
| TC-FO-2 | ✅ PASS | 3.2 | [144 KiB](../evidence/gif/TC-FO-2.gif) | @failover mock-ai-1 stopped: 20 items all finish non-ERROR, its upstream-row is down (V16) |

## 3. การจำแนกข้อบกพร่อง (เว็บผิด / แผนผิด / สคริปต์ผิด)

รายงานนี้เป็นผลของ**รอบสุดท้ายที่ผ่าน 107/107** · ระหว่างทางมีความล้มเหลวที่ถูกจำแนกและแก้ดังนี้ (ล้มจริงในการรันก่อนหน้า ไม่ได้ปิดบัง):

| # | อาการ | จำแนก | สาเหตุ / การแก้ |
|---|---|---|---|
| S-1 | การส่งชุดผ่าน `APIRequestContext` ได้ HTTP 400 `ต้องเลือกไฟล์อย่างน้อย 1 ไฟล์` (พบตอนสำรวจ D1 ก่อนรัน TC ใดสำเร็จ) | **สคริปต์ผิด** | Playwright `multipart` ใส่ field `files` ซ้ำหลายไฟล์ไม่ได้ · เปลี่ยน `Api.submit` เป็น `fetch` + `FormData` (`e2e/lib/sg.ts`) |
| S-2 | TC-G6-6 ล้ม (`result-row` ได้ 115 ไม่ใช่ 205) ในการรันเต็มครั้งแรก | **สคริปต์ผิด** | สคริปต์ล็อกอินเป็น `staff1` ซึ่งเห็นเฉพาะ U1 (G12 ทำงานถูก) แต่ตัวเติมคิวสลับ staff1/staff2 · แก้ให้ดูด้วย `reviewer1` |
| S-3 | วิดีโอ/GIF ของเฟส main หายหลังรันเฟส failover (GIF ได้ 1 ไฟล์จาก 107) | **สคริปต์ผิด** (เครื่องมือ) | Playwright ล้าง `outputDir` ทุกครั้งที่เริ่มรัน · แยกเป็น `out/artifacts-<phase>` |
| S-4 | TC-FO-2 ล้มหนึ่งครั้ง `page.goto: net::ERR_ABORTED` ที่ `/login` (TC-FO-2 รัน 3 ครั้ง: ผ่าน · ล้ม · ผ่าน) | **สคริปต์ผิด / ไม่เสถียรของ environment** | ไม่ได้ตรวจล็อกเว็บในขณะนั้น จึงยังสรุปสาเหตุไม่ได้ (รันซ้ำผ่าน) · เพิ่ม `gotoSafe` ลองใหม่ 1 ครั้งเฉพาะ `ERR_ABORTED` ในการ `goto` แรกของ context · รอบสุดท้ายผ่าน · ยังไม่รู้สาเหตุแท้จริง จึงนับเป็น flaky ที่ควรจับตา (Exit E9) |
| S-5 | GIF ของ TC ที่เรียกแต่ API (API-1, G6-7, G11-3, G12-2) ว่างเปล่า | **สคริปต์ผิด** | เพิ่ม `evidence()` แสดงผลที่วัดได้บนหน้า |

- **ข้อบกพร่องของเว็บ: 0** · **ข้อบกพร่องของแผน: 0** (ไม่ต้องแก้ TEST-PLAN หลังรัน) · **เว็บถูกแก้โดยฉัน: ไม่มี** (ไม่ได้แก้ซอร์สเว็บเลย)
- ข้อสังเกตของสเปกที่ไม่ใช่บั๊ก (O-1…O-6) อยู่ใน [EXPLORATION.md](EXPLORATION.md)

## 4. ประเมินตาม Exit Criteria (TEST-PLAN §6)

| # | เกณฑ์ | ผลจริง | ผ่าน? |
|---|---|---|---|
| E1 | TC Must ผ่าน 100% | 78/78 | ✅ |
| E2 | TC Should ผ่าน ≥ 95% | 29/29 | ✅ |
| E3 | severity 1 เปิดอยู่ = 0 | 0 | ✅ |
| E4 | severity 2 เปิดอยู่ ≤ 2 | 0 | ✅ |
| E5 | ชุด 30 รายการ < 60 s | 3.6 s | ✅ |
| E6 | ทุก FR/BR มี TC ที่ผ่าน | FR-01…FR-20 และ G1–G12, R1–R4 ผ่านตามตาราง §5 ของแผน · **ข้อยกเว้น:** FR-09 ส่วน timeout 60 s (TC-MAN-1) และ NFR-09 (TC-MAN-2) ยังไม่ได้ทำ · FR-21 ตรวจใน D5 | ⚠️ บางส่วน |
| E7 | TC อัตโนมัติมี GIF 100% | 107/107 | ✅ |
| E8 | ที่ล้มถูกจำแนก 100% | 5 รายการด้านบนจำแนกครบ | ✅ |
| E9 | flaky = 0 | พบ 1 ครั้ง (S-4) แล้วเพิ่ม retry เฉพาะจุด · รอบสุดท้ายไม่มี flaky แต่ไม่ได้รันซ้ำเพื่อพิสูจน์ | ⚠️ ไม่ยืนยัน |
| E10 | D5 ล้ม ≥ 3 กติกา | ล้ม 11 TC จาก 3 กติกา (R3, G3, G6) · จับได้ 3/3 ดู [BUG-HUNT.md](BUG-HUNT.md) | ✅ |

## 5. ข้อจำกัดของการทดสอบ

- ชุดนี้ผ่านทั้งหมดบนเว็บ `BUG_MODE=0` ซึ่งหมายถึงเว็บตรงกับ TC ที่ผมเขียน **ไม่ได้พิสูจน์ว่าเว็บถูกต้องตามชุดทดสอบลับของผู้สอน** (ค่าขอบอื่น/ลำดับอื่นอาจต่างกัน)
- G10 ที่ 89.9/90.1 ตรวจด้วยหน่วย (`rules-explain.test.mjs`) ไม่ใช่ E2E · FR-09 timeout 60 s, NFR-09, ตรวจ Bearer key ของ NGINX ยังไม่ได้ทำ (TC-MAN-1…3)
- Chromium เท่านั้น · build-stamp commit แสดง `nogit` เพราะ repository ยังไม่มี commit
- ~~D3 ไม่ได้ทำ~~ → **ทำแล้วภายหลัง (2026-12-22)** ดู [PLAN-REVIEW.md](PLAN-REVIEW.md) · ข้อความบรรทัดก่อนหน้าเรื่อง G10 89.9/90.1 และ TC-MAN-1…3 เป็นสถานะของแผน rev 1 ซึ่งถูกแก้แล้วใน rev 2 (TC-G10-5/6/7, TC-HOST-5/7, TC-NGINX-1)

## 6. วิธีรันซ้ำ

```bash
cd hw/app && cp .env.example .env && WEB_PORT=3440 docker compose -p sg40a up -d --build   # ครั้งแรก
bash hw/test/e2e/run.sh            # เฟส main + เฟส failover + GIF -> hw/evidence/gif/ · สรุป hw/test/e2e/out/summary-main.tsv
docker compose -p sg40a down -v    # เสร็จแล้ว
```
