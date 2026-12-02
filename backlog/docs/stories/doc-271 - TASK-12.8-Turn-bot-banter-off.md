---
id: doc-271
title: 'TASK-12.8: Turn bot banter off'
type: other
created_date: '2026-12-02T00:11:00Z'
updated_date: '2026-12-02T00:11:00Z'
---
# TASK-12.8: Turn bot banter off

Status: Done · Completed: 2026-12-01 · Epic: TASK-12 — Tune the trainer · Milestone: m-2 · Requirements: REQ-071 (071.5) · Branch: doit/TASK-12.8

## What was asked
The learner can turn bot banter (speech bubbles) off in Settings. The setting is saved at once, kept across launches, and changing it mid-session applies from the next table event. Turning banter off must never change any bot decision. Spec: doit/TASK-12.8/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | While the launch settings read is pending (or fails), the Table gets `botBanter = true` via `(settings ?? DEFAULT_SETTINGS).botBanter`. | yes | Same rule as `autoOpenReview` and `showOpponentStyles`. The read settles before a table can open. | Use `settings?.botBanter ?? false`. |
| A-2 | Turning banter off removes an on-screen bubble at once (next render); the existing effect clears its timer. No new timer. | yes | The learner turned it off to concentrate. The overlay freezes play. | Let the bubble run out its 1.5 s or 3 s. |
| A-3 | While off, events are still marked seen but nothing is shown or logged. After turning it back on, earlier events never show; the next new event can. The 10-hand cap counts only shown bubbles. | yes | Task says a change applies "from the next table event". A bubble never shown should not silence a bot. | Log would-be bubbles while off. |
| A-4 | AC#2 is proven with the pure seeded 1,000-hand session (as in `tests/table/banter-cap.acceptance.test.ts`) feeding a `useBanter` probe; scripted unit tests cover every state; the browser covers rendered bubbles. | yes | Rendering the table about 12,000 times in happy-dom would take tens of seconds. | Render the full table per state. |
| A-5 | The 1,000-hand test runs in the normal suite. | yes | It checks correctness, not speed; precedent is the banter-cap test. | Move to the `TLH_SLOW_TESTS=1` group with a 100-hand twin. |
| A-6 | ~~The browser replay check is opt-in slow (`e2e:slow`).~~ **Superseded by Q-2**: it runs on every push. | yes | Original: standing rule keeps slow checks out of every push. | n/a (already reversed) |

## Clarifications and decisions
Autopilot: both questions were auto-accepted (recommended). Listed for your review.

- **Q-1 (auto-accepted): placement and three cross-story locked-test edits.** A native checkbox labelled `Bot banter`, last control in Display after "Show opponent styles at the table". It needs three edits to locked tests owned by earlier stories; no assertion was removed:
  1. `e2e/settings.spec.ts` (TASK-12.1): `Bot banter` added to the control list and Tab order.
  2. `tests/ui/settings-overlay.acceptance.test.tsx:163` (TASK-12.3): overlay input count 6 → 7. The every-input-disabled check is unchanged.
  3. `tests/ui/opponent-styles.acceptance.test.tsx:87` (TASK-12.2): Display checkbox count 1 → 2. Line 81 still pins exactly one styles toggle.
- **Q-2 (auto-accepted): recorded deviation from spec A-6 and SPEC-07's "slow group" wording.** Review r1 raised a MAJOR: the App → TableScreen → Table → `useBanter(enabled)` wiring was checked only by the opt-in slow replay spec, so a broken prop would pass `npm test` and `npm run e2e`. The spec assumed ~60 hands and 240 s, but with the pinned seed the first bubble is at hand 5, so the run takes about 4 s. `e2e/bot-banter-replay.spec.ts` now runs on every push (about 6 s), plays to the first-bubble hand plus 5, and is not in `e2e:slow`.
- D-1..D-5 (spec): checkbox in the shared `SettingsContent` (so it also appears in the Table overlay); `useBanter` gets a fourth `enabled` parameter; no storage change (`botBanter` already existed since TASK-12.1).

## What was built
- `src/ui/settings/SettingsScreen.tsx`: `withBotBanter` helper and the `Bot banter` checkbox (disabled until settings are read).
- `src/ui/table/useBanter.ts`: `enabled` parameter (default `true`). Off: no bubble, no log write, no timer; events are still marked seen.
- `src/ui/table/Table.tsx`, `TableScreen.tsx`, `src/ui/App.tsx`: `botBanter` prop chain from saved settings.
- Tests: `tests/ui/bot-banter.acceptance.test.tsx`, `tests/ui/bot-banter.test.tsx`, `e2e/bot-banter.spec.ts`, `e2e/bot-banter-replay.spec.ts`, plus the three locked edits above.
- `docs/ui/navigation.md`: "Display: Bot banter" paragraph.
- No new dependencies, no DB bump. Diff outside doit/: 17 files, +742/−33 (line budget 709 vs 620 planned: warn only, almost all tests).

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| 01, 02 | Checkbox label, placement, default on; whole-record write | acceptance SSR + spy test | PASS | markup on/off/loading; spy gets `{...S, botBanter:false}` then `true` |
| 03, 04 | Off shows no bubble/timer; mid-hand toggle | `bot-banter.test.tsx` with enabled control | PASS | A-2, A-3, cap controls |
| 05, 06 | 1,000 hands: no bubble off; identical bot actions | acceptance 1,000-hand test | PASS | on-run control shows ≥50 distinct bubbles |
| 07 | Browser replay on vs off | `bot-banter-replay.spec.ts` | PASS | zero bubbles every step when off; equal stored actions; local requests only |
| 08, 09 | Default on; saved at once; kept after relaunch | `bot-banter.spec.ts` | PASS | Chromium and WebKit, axe, 44x44 targets |
| 10 | Related e2e/vitest | settings, overlay, styles, pace, speed specs | PASS | 103 passed, 1 pre-existing skip |
| 11 | Gates | lint, typecheck, `npm test` | PASS | 1965 passed / 0 failed; CI and Visual green; locked and engine/bots/storage files unchanged |
| 12, 13 | No new strategy text; docs | judge | PASS | `docs/ui/navigation.md:69` |

Judge round 1: all 13 SPEC items PASS, no failures, no escalation. Judge also played the built app in both browsers (bubble vanished on uncheck, survived reload, returned on re-check, 170 pinned hands identical on vs off).

## Review
Two rounds. Round 1 (code): one MAJOR plus two MINOR; security clean. All fixed in `e14fcbca`; round 2 clean for both reviewers.
- MAJOR `wiring-only-covered-by-opt-in-slow-test`: fixed by Q-2.
- MINOR `replay-stops-at-first-bubble-hand`: both runs now play to H+5, so the comparison covers hands where banter log and cap state differ.
- MINOR `duplicates-headerHand-helper`: now imports the shared `headerHand`; null guarded with `expect(first).not.toBeNull()`.

### Process note
`fix-brief.md` told the builder to use the Edit tool on the unlocked replay spec. The builder instead edited it with a Python script. The orchestrator checked the diff: no assertions were removed and one was added.

### Non-blocking review notes (deliberately not fixed)
None remain from round 2 (no findings). Round 1 observation, not a finding: the vitest 1,000-hand on/off comparison (SPEC-06) is close to tautological, since the probe reads the pure session and `botRandom(turn.seed)` is rebuilt every turn. AC#3 rests mainly on the separate-generator design, backed by the browser replay.

## How to try it
- Settings → Display → untick `Bot banter` (also in the in-table Settings overlay). Bubbles stop at once and stay off after reload.
- `npx playwright test e2e/bot-banter.spec.ts e2e/bot-banter-replay.spec.ts`
- `npx vitest run tests/ui/bot-banter.acceptance.test.tsx tests/ui/bot-banter.test.tsx`

## Run metrics
Questions asked 0 (2 auto-accepted) · assumptions logged 6 (A-6 superseded) · review rounds 2 · judge rounds 1 · gate runs 2 · escalations 0 · changed lines +742/−33 across 17 files.

## Known limitations and follow-ups
No follow-ups. The `e2e/settings-overlay.spec.ts:315` WebKit flake was not seen in this run.

### Not tracked (infra, below the value bar)
- [infra] Builder bypassed the Edit-tool instruction with a Python script. It caused no failure (diff checked, no assertion removed), so it is not a follow-up.

## Lessons for the factory (proposals — not applied)
- The spec's Spec Detective rule "slow checks go to the slow group" was applied from an estimate (60 hands, 240 s) without measuring. Propose: when a spec places a test in the opt-in slow group, require a measured or bounded runtime, and require that any wiring the test alone proves also has an every-push check. This cost one review round.
- Builder ignored the "use the Edit tool" fix-brief instruction. Propose: have the orchestrator's post-fix diff check (already done here) be a standard step for edits to locked-adjacent files.
