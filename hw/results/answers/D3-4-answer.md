# D3-4 · คำตอบของ AI

- ขั้น: D3
- ผู้ตอบ: OpenAI Codex CLI v0.179.0 (`codex exec -s read-only`; โมเดลตามหัวล็อก gpt-6.3-astra) · สั่งรันโดย Claude Code ผ่าน Bash
- พรอมต์ที่ตอบ: [D3-4-prompt.md](D3-4-prompt.md)
- ข้อความด้านล่างคือคำตอบ/รายงานฉบับสุดท้ายของ AI ตรงตัว (ปกปิดเฉพาะ nonce)
- ไฟล์ที่ส่งมอบ (อยู่ที่อื่นใน repo): `../../test/evidence/codex-review/review_raw.md` · `../../test/evidence/codex-review/RUN.md`

---

# TEST-PLAN Independent QA Review

Reviewed against REQUIREMENTS, USER-STORIES, and TEST-DATA. Findings concern test design and coverage, not confirmed application defects.

## Findings

| ID | Severity | TC or requirement affected | Problem | Suggested fix |
|---|---|---|---|---|
| QA-01 | High | TC-G6-6, G6 | The expected 429 occurs whether urgent items are counted or excluded. This test cannot detect the intended defect. | Queue 199 normal + 5 urgent, then submit 1 normal. Expect acceptance and normal pending count 200. |
| QA-02 | High | G6, FR-05, US-20 | Pausing the Dispatcher tests `QUEUED` items but does not prove that `PROCESSING` items count toward the limit. | Hold 1 normal item in `PROCESSING` and 199 in `QUEUED`. Submit 1 normal and expect 429 with `Retry-After: 60`. |
| QA-03 | High | G6, FR-05 | No concurrent submission test. Two requests could independently pass the capacity check and exceed 200. | At P=199, submit two simultaneous normal batches of 1. Exactly one must succeed and one must return 429. |
| QA-04 | High | TC-G8-2/7, FR-12, US-12 | Only the original status is checked. Reviewer identity, modification time, and preservation of previous audit information are unverified. | Perform two overrides, reload, and verify original status, reviewer, timestamps, and retained audit information. |
| QA-05 | High | TC-G12-1/2, NFR-12 | Cross-unit isolation is tested asymmetrically. UI hiding alone cannot establish API or image access restrictions. | Seed both units. Test both staff accounts through UI, API, and direct item/image access. Assert own-unit visibility and foreign-unit denial. |
| QA-06 | High | G12, FR-02, US-13/14 | Missing explicit reviewer denial for `/telemetry`, admin denial for direct image access, and staff submission using another unit's identifier. | Complete the role × capability matrix for pages and APIs. Verify submitted items cannot be assigned to another unit by staff. |
| QA-07 | High | TC-API-1, FR-17 | Only the test key is checked. `ENABLE_TEST_API=0` and authorization of both test endpoints are unverified. | Test both endpoints with missing, incorrect, and valid keys, then repeat with the feature disabled. Verify rejected calls leave state unchanged. |
| QA-08 | High | TC-STORE-1, FR-06/07 | Global setup enables the Dispatcher. Items may already be `PROCESSING` or finished before the initial `QUEUED` assertion. Receipt time is also unchecked. | Pause before submission, verify every stored row, unit, urgent flag, receipt time and absent `seq`, then resume and verify transitions. |
| QA-09 | High | TC-FO-1, TC-MAN-3, FR-08 | Upstream counts and rejection of invalid keys do not prove that Dispatcher requests carry the correct Bearer header or that raw results and response headers are persisted. | Capture sanitized mock request metadata. Verify authentication, per-attempt request count, `X-Upstream`, `X-Request-Id`, and stored raw results. |
| QA-10 | High | TC-NFR8-1, NFR-08 | Checking only IDs shown in results can pass if IDs are missing. Retry attempts and duplicate IDs across rows are unaddressed. | Require nonempty, unique IDs where applicable. Correlate result records and attempt logs with exactly one matching NGINX entry per request ID. |
| QA-11 | High | TC-MAN-1, FR-09, G5 | Timeout coverage is optional and tests only a delay above 60 seconds. Three full timeouts also exceed the standard 120-second TC limit. | Use an isolated delayed mock with a dedicated timeout budget. Test below, at, and above 60 seconds using controlled timing. Verify three attempts, `ERROR`, and no fourth request. |
| QA-12 | High | TC-MAN-2, NFR-09 | The 90-second recovery threshold is unsupported by the supplied requirements. Restarting a 200 ms mock during `PROCESSING` is race-prone. | Confirm the recovery timeout from the implementation contract. Hold an in-flight request, restart deterministically, and verify recovery without lost or duplicated items. |
| QA-13 | High | TC-FO-2, FR-15, US-22 | Stopping an upstream before submitting work tests an already degraded system. It misses failure during active processing. A fixed 10-second wait is unreliable. | Stop one upstream during sustained traffic. Poll health, verify subsequent requests use the survivor, and restore both upstreams in cleanup. |
| QA-14 | Medium | TC-G10-1/3/4, G10 | The claim that 89.9% and 90.1% require at least 1,000 items is incorrect after rounding. The E2E cases miss the specified adjacent boundaries. | Use 89 OK + 10 WARN = **89.9%**, 9 OK + 1 WARN = **90.0%**, and 91 OK + 10 WARN = **90.1%**. Verify red, none, none. |
| QA-15 | Medium | G9, G10, US-16 | No test distinguishes comparison of the rounded rate from comparison of the raw percentage. | Use 188 OK out of 209 valid items = 89.952…%, rounded to 90.0%. Expect no red highlighting. Seed in batches while allowing the queue to drain. |
| QA-16 | Medium | TC-G8-4/5, G8 | Thai BMP characters do not distinguish Unicode code-point counting from JavaScript UTF-16 length. The 10-character Thai fixture is unspecified. | Add `12345678😀` (9 code points, reject) and `123456789😀` (10, accept). Specify exact Thai fixtures too. |
| QA-17 | Medium | TC-PRI-1/2/3, G7 | Missing the explicitly documented simultaneous WARN case and an R1 ALERT competing with WARN. | Add `p4_nh0_nm1_nv1` → WARN and `p5_nh1_nm1_nv0` → ALERT. |
| QA-18 | Medium | TC-G4-1/3, G4 | “Next may be urgent” is an ambiguous assertion. The aggregate conditions can permit an incorrect normal-first schedule. | With both groups continuously waiting, assert the exact initial sequence `UUUUN UUUUN UU` using `data-seq`, where U is urgent and N is normal. |
| QA-19 | Medium | TC-G5-1/2/4, FR-19/20 | “Normal result” is imprecise. Checking `attempts=3` alone cannot prove no fourth HTTP call. Resubmission identity is unspecified. | Expect ALERT for the supplied `fail2` fixture. Verify actual mock call counts, unchanged original ERROR row, new item and batch IDs, and fresh attempts. |
| QA-20 | Medium | TC-G1-1/4, TC-G2-*, TC-G3-3, FR-04 | UI rejection may prevent submission entirely, leaving server-side validation untested. | Repeat invalid batches directly through the submission API. Verify rejection and zero new persisted items, including when existing rows are present. |
| QA-21 | Medium | G1–G3, FR-04 | Missing urgent lower-bound coverage and a valid batch whose combined size exceeds 5 MiB. An incorrect aggregate size limit could pass. | Add urgent batches of 0 and 1, and two valid 3 MiB images in one batch. Expect rejection, acceptance, and acceptance respectively. |
| QA-22 | Medium | TC-G6-7, G6 | Formula coverage stops at the first increase. An implementation capped at 120 seconds could pass. | Add P+n=216 → 120, 217 → 180, and 230 → 240 seconds. |
| QA-23 | Medium | TC-G9-5/8, FR-13 | Date tests do not establish whether grouping uses submission time, completion time, or override time. Real-time default-date checks can fail around midnight. | Submit before Bangkok midnight, complete and override afterward. Verify attribution to the submission date. Freeze or consistently capture the reference clock. |
| QA-24 | Medium | TC-G11-1/2, FR-14 | CSV parity could pass when both UI and CSV contain the same calculation error. Selected-date filtering is unverified. | Seed two dates and two units. Export a selected date and compare every field against independently calculated expected values. |
| QA-25 | Medium | TC-G1-3, E5, NFR-05 | The plan requires `<60 s`, while the requirement permits completion within 60 seconds, including exactly 60. The measurement start is undefined. | Use `≤60 s`. Start a monotonic timer at submission and stop when all 30 distinct items reach terminal states. |
| QA-26 | Medium | TC-HEALTH-1, NFR-06 | A successful health response does not establish startup within 600 seconds if the service was already running or timing starts late. | Run from a clean startup, record the defined start time and first successful health response, and enforce the 600-second limit. |
| QA-27 | Medium | TC-RES-1/2, FR-11 | No explicit verification that all expected items appear exactly once. Seeding 300 pending normal items conflicts with G6. | Seed using valid batches with controlled draining. Verify the complete expected ID set, row attributes, newest-first ordering, and single-page visibility. |
| QA-28 | Medium | TC-MOCK-1/3, FR-19 | `gate.jpg` → OK alone cannot prove fallback to exactly P=3, NH=NM=NV=0. The PNG classification fixture is unspecified. | Assert all four raw counts. Specify a PNG with a non-OK expected classification to detect fallback parsing. |
| QA-29 | Medium | TC-FO-1, TC-NFR8-1, FR-15 | Accumulated NGINX logs or telemetry counters may satisfy assertions using traffic from previous TCs. Reset behavior for these sources is unspecified. | Capture baseline counters and log offsets. Assert changes attributable only to the current test's request IDs. |
| QA-30 | Medium | E6, E9, FR-21 | One passing TC per requirement can conceal failed acceptance criteria. Conditional reruns cannot establish zero observed flakiness across the suite. | Track coverage per acceptance criterion. Run the full normal suite twice independently and compare outcomes. Count distinct mutated rules separately for D5. |
| QA-31 | Medium | NFR-01–04, 07, 10–11 | Deferral to M/C is explicit, but this plan provides no linked execution cases or evidence gates for those requirements. NFR-07 is only partially addressed by MAN-3. | Link a separate M/C verification matrix with thresholds, evidence artifacts, and completion gates. Include repository-wide secret checks and deployment restrictions. |
| QA-32 | Low | TC-R3-5, D-R3-5 | `2/3` is labelled 66%, although the actual value is 66.666…%. The expected ALERT is correct. | Label it `66⅔%` or retain the exact fraction. |
| QA-33 | Low | US-24, FR-11 | Optional status filtering has no test or explicit exclusion. | Add a filter/reset test preserving row IDs and attributes, or explicitly defer US-24. |
| QA-34 | Low | TC-G1-1, TC-G9-9, priorities | Empty-batch rejection and per-unit reporting are marked Should despite corresponding Must user stories. | Promote both cases to Must and update the priority totals and exit criteria. |

## Summary

**34 findings — 13 high, 18 medium, 3 low.**

- **Strong coverage:** R1–R4 classification boundaries, file-size boundaries, urgent upper limits, and basic report arithmetic.
- **Highest risks:** Queue capacity enforcement, authorization isolation, override audit history, timeout recovery, and upstream request verification.
- **Incorrect or ineffective expectations:** TC-G6-6 cannot detect urgent-counting defects, NFR-05 uses an unnecessarily strict time boundary, and G10's claimed 1,000-item minimum is incorrect.
- **Flakiness risks:** Dispatcher races, fixed failover sleeps, uncontrolled clocks, and accumulated logs.

**Recommendation: Revise before approval.** Resolve the high-severity findings and correct the boundary cases before treating the traceability matrix as evidence of complete coverage.
