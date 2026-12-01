---
id: doc-255
title: >-
  TASK-13.6: Migrate my stored data in order when a new version changes the
  schema
type: other
created_date: '2026-12-01T02:09:00Z'
updated_date: '2026-12-01T02:09:00Z'
---
# TASK-13.6: Migrate my stored data in order when a new version changes the schema

Status: Done · Completed: 2026-11-30 · Epic: TASK-13 — Rely on a private offline app · Milestone: m-2 · Requirements: REQ-054 (REQ-054.1, REQ-054.2) · Branch: doit/TASK-13.6

## What was asked
When a new build changes how data is stored, the stored data must be upgraded in order, one version at a time, the first time the new build opens the database. Each logical store records its schema version. A failure must roll back, and the launch splash must stay up until migrations finish. Hand records stored before TASK-3.12 (no `decisions`) had to become readable again (AC#6). Spec: doit/TASK-13.6/spec.md.

## Assumptions made without asking — please review
Q-1 was the user's own choice. Q-2 to Q-4 were auto-accepted at the recommended option. A-1 to A-7 are the spec's assumptions.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | (User's choice, A) Step 5→6 adds `decisions: []` and `unreviewable: true` to each decision-less hand record that still parses. The database moves to version 6. | Field change yes; the version bump is one-way for older builds | Records readable again, no data loss | Regrade (option B) would be a later step 6→7 |
| Q-2 | Per-store schema version = the single IndexedDB version, reported per store by `schemaVersions()`. Nothing new is persisted. | yes | Stores cannot drift apart: every step runs in one transaction | Persist a `schemaVersions` record in `meta` |
| Q-3 | Unreviewable hands count in hand counts, style stats, BB/100 and sit-and-go results, and as 0 major errors in the major-error chart. | yes | No stats code or trend format change | Exclude them from the error chart |
| Q-4 | Version 5→6 re-pins in 13 test and e2e files, 7 of them locked (owners TASK-10.1, 12.12, 2.10, 2.16, 12.2, 2.11, 11.12). Only the version literal changed. | yes | Follows from Q-1 = A | Revert the literals (only if the bump is dropped) |
| A-1 | Steps chain through a `done` callback, not Promises, inside the versionchange transaction. | yes | IndexedDB auto-commits a transaction with no pending request | Promise chain |
| A-2 | A step that throws, or a `rewriteRecords` function that throws, aborts the transaction; the open rejects. | yes | Atomic rollback | none needed |
| A-3 | A storage rejection at launch is logged (`Stored data could not be opened`) and Home still opens. A strategy rejection still shows the failed splash. | yes | Matches today's behaviour; error screen is TASK-13.7 | Block the splash on storage failure |
| A-4 | A repeated `done()` is ignored; a step that never finishes makes the open reject with `Migration did not finish: step N→N+1`. | yes | Guards an early commit | none |
| A-5 | `checkSchema` throws `RangeError('Invalid schema: steps')` unless step `from` values are exactly 0..version−1. | yes | A gap is a programming error | Sort or dedupe silently |
| A-6 | e2e helpers that open at version 5 now open at 6; their store ladders are unchanged. | yes | Version 6 adds no store | none |
| A-7 | The fixture "test build" is `openHandStore(…, TEST_SCHEMA)`, defined in the tests. | yes | No test hook in `src/` | none |

## Clarifications and decisions
- Q-1 (legacy hands): autopilot stopped because the version bump is irreversible. The user chose option A on 2026-11-30.
- Q-2, Q-3, Q-4: auto-accepted recommendations (see the table).
- D-1 single database-wide schema version. D-2 step 5→6 as in Q-1. D-3 unreviewable hands counted in stats (Q-3). D-4 the 13 version re-pins (Q-4).

## What was built
- `src/storage/migrations.ts` (new): `Schema`, `MigrationStep`, `checkSchema`, `runMigrations`, `rewriteRecords`, `SCHEMA_STORES`/`schemaVersions`, and `APP_SCHEMA` at version 6. Steps 0→1 to 4→5 were moved verbatim from the old `oldVersion < N` ladder. Step 5→6 marks legacy hands. It owns the store-name constants.
- `src/storage/hand-store.ts`: `openHandStore(factory, name, openTimeoutMs, schema = APP_SCHEMA)` runs the due steps from `onupgradeneeded`. It rejects an unfinished chain. `DB_VERSION = APP_SCHEMA.version`. New `ready()` and `schemaVersions()` on the store.
- `src/table/hand-record.ts`: `HandRecord.unreviewable?: true`, its parse rule, and `legacyHandRecord(value)`.
- `src/ui/splash/launch.ts` (new) and `src/ui/AppRoot.tsx`: `launchReady(strategy, storage)` keeps the splash up until strategy data and the database open (with migrations) settle.
- Tests: `tests/support/schema-fixture.ts` (shared fixture), `tests/storage/schema-migration.acceptance.test.ts`, `tests/ui/launch.acceptance.test.ts`, `tests/storage/migrations.test.ts`, `tests/table/hand-record.test.ts` (extended), `e2e/schema-migration.spec.ts`. The 13 version re-pins are listed in changes.md.
- Docs: `docs/storage/migrations.md` (new), `hand-records.md`. After the judge's finding J-1-01, `persistent-storage.md`, `settings.md` and `sessions.md` now say version 6 and point to migrations.md instead of describing the inline ladder.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..04, 07 | Per-store versions, in-order steps, rollback | schema-migration acceptance test (5 tests) | PASS | judge round 1 |
| SPEC-05, 13 | Splash waits for migrations | launch acceptance test | PASS | judge round 1 |
| SPEC-06, 11, 12 | Built app: v5 seed upgraded to v6 before Home, legacy hand marked, stats count it | e2e/schema-migration.spec.ts, Chromium + WebKit (6 tests) | PASS | judge round 1 |
| SPEC-08 | Legacy hand parse | hand-record test | PASS | judge round 1 |
| SPEC-09, 10 | Runner edge cases | migrations.test.ts | PASS | judge round 1 |
| SPEC-14..16 | Re-pins, docs | suites, docs | PASS | J-1-01 (docs) fixed afterwards |

- Gate build-1: PASS. `npm test`: 461 files passed (12 skipped), 1885 tests passed (69 skipped), coverage thresholds met, `migrations.ts` 100% statements. Full Playwright: 665 passed, 33 skipped. Playtest 10,000 hands seed 42: 0 invariant violations. Branch CI and Visual runs succeeded.
- The SPEC-06 e2e originally passed even with `AppRoot` reverted, because `main.tsx` opens the database early. An init script now delays the open's `success` by 1 s, and a mutation check confirmed it fails when the change is reverted.
- Judge: PASS in round 1, with one LOW finding (J-1-01, stale storage docs), fixed in this docs step. No code or test changes were made after the judge.

## Review
Round 1: 0 blocking findings.

### Non-blocking review notes (deliberately not fixed)
- MINOR `src/storage/hand-store.ts:106`: redundant `finished` flag next to the reader returned by `runMigrations`.
- MINOR `src/storage/migrations.ts:75` and `:103`: a throwing step's error is swallowed and the open rejects with a generic AbortError. TASK-13.7 owns the error screen.
- NIT (security) `src/table/hand-record.ts:513`: `parseHandRecord` accepts `unreviewable: true` on any stored record. Not exploitable. `decisions` must still be `[]`, and the other fields are still validated.

## How to try it
- `npm test`
- `npm run build && npx playwright test e2e/schema-migration.spec.ts`
- Read `docs/storage/migrations.md` for how to add a step and a fixture test.

## Run metrics
Questions asked 1 (Q-1, answered by the user) · assumptions logged 7 (A-1..A-7) plus Q-2..Q-4 auto-accepted · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 1 (Q-1) · changed lines 1321 (gate build-1).

## Known limitations and follow-ups
- [trainer] Log the failing step index and error in `runMigrations`/`rewriteRecords` before aborting, so TASK-13.7 can show which step failed. Owner: TASK-13.7.
- [trainer] Real advice and grades for legacy hands (Q-1 option B) remain out of scope. Hands stay unreviewable.
- Not tracked (infra, below the value bar): the redundant `finished` flag in `hand-store.ts` (cosmetic).

## Lessons for the factory (proposals — not applied)
- Spec §5 listed the files to edit but missed three storage docs that state the DB version, and the builder stopped at the file budget. The judge then caught it (J-1-01). Proposal: the spec template should require a grep for the old version literal across `docs/` when a story bumps a version.
- The version bump was an irreversible decision found only at spec time, so autopilot stopped there. Proposal: let the spec stage flag one-way changes early, with the question asked at draft time.
