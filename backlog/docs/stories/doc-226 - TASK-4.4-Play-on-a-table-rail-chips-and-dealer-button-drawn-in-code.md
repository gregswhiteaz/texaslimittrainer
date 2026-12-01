---
id: doc-226
title: 'TASK-4.4: Play on a table, rail, chips and dealer button drawn in code'
type: other
created_date: '2026-11-29T19:30:00Z'
updated_date: '2026-11-29T19:30:00Z'
---
# TASK-4.4: Play on a table, rail, chips and dealer button drawn in code

Status: Done · Completed: 2026-11-29 · Epic: TASK-4 · Milestone: m-2 · Requirements: REQ-067 (.1-.4), REQ-057.1, REQ-058.1, REQ-059 · Branch: doit/TASK-4.4

## Awaiting your review: the four table snapshot baselines (D-2 / Q-2)
Autopilot accepted these images. Please look at them. If you dislike the look, a follow-up story changes the art and regenerates them.
- `e2e/table.visual.spec.ts-snapshots/table-preflop-chromium-darwin.png`
- `e2e/table.visual.spec.ts-snapshots/table-preflop-webkit-darwin.png`
- `e2e/table.visual.spec.ts-snapshots/table-preflop-chromium-linux.png`
- `e2e/table.visual.spec.ts-snapshots/table-preflop-webkit-linux.png`

The macOS pair was made locally by the builder. The Linux pair came from the Visual workflow artifact (run 46299892050) and was committed unchanged by the orchestrator (0580ba09).

## What was asked
Draw the table felt, rail, chips and dealer button in code. Felt is #2F6B4F with a subtle texture, rail is flat #24543E, chips use the logo colours (red #D7262E, navy #1F3A6E, silver #C9CED6), and the TLH logo stays the only image file. "Subtle" is measured on a 200 x 100 px felt sample: mean within 6 of the base per channel, standard deviation 1 to 8, no pixel more than 24 away. An approved table snapshot is a deliverable. Spec: doit/TASK-4.4/spec.md (13 spec items, 8 ACs, 13 DoD items).

## Assumptions made without asking - please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 / D-1 | Chips are a three-colour CSS set with no text: navy = one big bet, red = one small bet, silver = remainder, at most 5 overlapping chips, placed beside each seat's "This street $X" line. TASK-4.5 will move them in front of the seats. | yes | Chips in front of seats and chip movement belong to TASK-4.5. | Change `src/table/chips.ts` and the CSS |
| Q-2 / D-2 | macOS baselines made locally; Linux baselines from the Visual workflow, committed unchanged; autopilot approved them. | yes | Uses only normal CI minutes. | Regenerate via `visual.yml -f update=true` |
| D-3 | Snapshot scene is a new harness scene `preflop-raise` (storyboard PREFLOP, 6-max), full 1280x720, default threshold. | no | Deterministic. | n/a |
| A-1 | `src/ui/theme.ts` exports `BRAND` and `CHIP_ART`; one test pins BRAND to the five REQ-067.4 values and another checks `styles.css` matches. | yes | CSS cannot import TS. | Use runtime CSS variables |
| A-2 | Felt texture: two 45-degree `repeating-linear-gradient` layers (white 0.035 alpha, black 0.07 alpha); `background-color` stays #2f6b4f. | yes | Probed within bounds in both engines; no image used. | Tune recipe |
| A-3 | Rail is the existing flat 14 px #24543e border. | yes | Already exact. | n/a |
| A-4 | Felt sampling hides everything but the felt paint, then takes a 200x100 CSS px clip decoded on an in-page canvas. | yes | No new dependency. | Add pngjs |
| A-5 | Dealer button is a 22x22 inline SVG (off-white disc, silver ring, "D"), `aria-hidden`, with the hidden "Dealer button" text kept. | yes | Same position, so no layout test moves. | Other look |
| A-6 | Chips are 12x12 CSS spans with fill and dashed edge from `CHIP_ART`, overlapping by 5 px. | yes | Locked test forbids extra SVGs in the user seat. | SVG chips |
| A-7 | The table visual test runs under Playwright, on macOS and on Linux only with `TLH_VISUAL_LINUX=1`. | yes | Same as the cards visual test. | n/a |
| A-8 | Source image scan covers `src/` and `public/` for png, jpg, jpeg, gif, webp, svg, ico, avif; allowlist is `src/assets/tlh-logo.jpg`. Build-output scan is in the tooling group. | yes | Always-run sweep holds the guard. | n/a |
| A-9 | The Visual workflow keeps one job, now running both card and table visual specs. | yes | Locked CI test expects 2 jobs. | Second job |
| A-10 | `chipStack` returns at most 5 chips; shown whenever the street line shows, including after the hand ends. | yes | Fits the seat box. | Hide after hand |

Recorded deviations from the spec: the rail sample test also hides `.table-seats`; the image-asset test disables chai's output truncation so a stray-file name is fully visible.

## Clarifications and decisions
Q-1 and Q-2 were auto-accepted (recommended answers) under autopilot; see assumptions above. No questions were asked of the user. No escalations.

## What was built
- `src/ui/theme.ts` (new): `BRAND` colours and `CHIP_ART` fill/edge per chip colour.
- `src/table/chips.ts` (new): `chipStack(amount, smallBet, bigBet)` returns up to 5 colours, largest first. Example at $4/$8: 2 -> silver, 4 -> red, 8 -> navy, 12 -> navy + red.
- `src/table/table-view.ts`: `SeatView.chips`.
- `src/ui/table/TableArt.tsx` (new): `Chip`, `ChipStack`, `DealerButton`; `Table.tsx` uses them (`span.seat-street` wraps the street line and stack).
- `src/ui/styles.css`: felt crosshatch, chip and stack styles, dealer SVG sizing.
- Tests and support: `e2e/support/pixels.ts`, scene `preflop-raise`, `e2e/table-art.spec.ts`, `e2e/table.visual.spec.ts`, `tests/table/chips.test.ts`, `tests/ui/table-art.acceptance.test.tsx`, `tests/ui/image-assets.acceptance.test.ts`, `tests/support/image-assets.ts`, `tests/toolchain/build-images.acceptance.test.ts`.
- CI and docs: `.github/workflows/visual.yml` runs both visual specs and uploads `e2e/*.visual.spec.ts-snapshots/*-linux.png`; `tests/ci/visual-workflow.test.ts` requires the table baselines (darwin and linux); `README.md`; `tools/ci/tooling-changed.js` lists the snapshots folder.
- No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..03 | Felt mean, subtle texture, rail colour | Playwright pixel sampling, Chromium + WebKit | Pass | e2e/table-art.spec.ts |
| SPEC-04, 05 | Chip colours, no image loaded | Playwright + unit | Pass | table-art spec and acceptance |
| SPEC-06, 07 | Build output and source tree hold only the logo | vite build scan; sweep test | Pass | build-images and image-assets tests |
| SPEC-08, 10 | Dealer button keeps role/name; flow and accessibility | Unit + Playwright | Pass | table-art tests |
| SPEC-09 | Approved snapshot | Visual spec, 4 baselines | Pass | Visual run 46300449568 |
| SPEC-11, 12 | Brand tokens single source; chip rule | Unit | Pass | chips.test.ts |
| SPEC-13 | Project checks, wrap-up | lint, typecheck, test, CI | Pass | CI run 46300449569 |

- Judge round 1: PASS, 13/13 spec items, all 8 ACs and 13 DoD items proven. `npm run lint && npm run typecheck && npm test`: 1699 passed, 62 skipped, coverage thresholds met (92.23% lines). Full `npm run e2e`: 557 passed, 21 skipped, 0 failed. Locked-test hashes intact. Live check at 1280x720 showed the art and only the logo image loaded.
- CI on the build commit was green except Visual, which failed only because Linux baselines were missing (expected, D-2). After the orchestrator committed them (0580ba09), CI and Visual were both green.

## Review
No blocking findings. Round 1 (code and security).

### Non-blocking review notes (deliberately not fixed)
- MINOR (code): the table baseline presence check covered only darwin files. The orchestrator fixed it in 0580ba09, so it now covers linux too.
- NIT (security) / LOW J-1-02 (judge): `chipStack` builds the full navy and red arrays before slicing to 5. An absurd amount could run out of memory, and NaN stakes make `Array(NaN)` throw. No untrusted path reaches it. Optional fix: clamp counts first and use `Number.isFinite`.
- NIT (code): `isImageFile` splits the name by hand instead of using `path.extname`.

## How to try it
- `npm run lint && npm run typecheck && npm test`
- `npm run e2e -- e2e/table-art.spec.ts e2e/table.visual.spec.ts` (visual spec runs on macOS)
- `npm run build && npm run preview`, then New game -> Start game.
- Regenerate Linux baselines: `gh workflow run visual.yml --ref <branch> -f update=true`.

## Run metrics
Questions: 2 (auto-accepted) · assumptions logged: 10 plus 3 decisions · review rounds: 1 · judge rounds: 1 · gate runs: 2 · escalations: 0 · sendbacks: 0 · changed lines: 719 (gate count, before the Linux PNGs).

## Known limitations and follow-ups
- Review the four baselines (above); a rejection means a follow-up art story.
- Chips sit beside the street line, not in front of seats; TASK-4.5 owns the move, amounts and chip movement. No animation (TASK-4.6).
- Follow-ups: none that meet the value bar. The chipStack clamp (J-1-02) is unreachable from user input, so it is optional and not tracked. The `path.extname` NIT is cosmetic.
- Not tracked (infra, below the value bar): none. The visual-workflow presence check gap was fixed in this run.

## Lessons for the factory (proposals - not applied)
- The first Visual run is expected to fail on a story that adds Linux baselines, which costs one CI cycle. The spec could state up front that the builder pushes, collects the artifact PNGs and commits them, and that the presence test requires both platforms from the start, which would have avoided the MINOR finding.
