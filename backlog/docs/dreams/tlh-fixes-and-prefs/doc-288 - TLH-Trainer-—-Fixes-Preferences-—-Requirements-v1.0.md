---
id: doc-288
title: TLH Trainer — Fixes & Preferences — Requirements v1.0
type: specification
created_date: '2026-12-12T17:43:00Z'
updated_date: '2026-12-12T17:43:00Z'
tags:
  - dream-tlh-fixes-and-prefs
---
# Requirements: TLH Trainer — Fixes & Preferences

Baseline: v1.0 APPROVED by user on 2026-12-12
Dream slug: tlh-fixes-and-prefs   ·   Vision: dreams/tlh-fixes-and-prefs/vision.md
Builds on: dreams/limit-holdem-trainer/requirements.md (baseline v1.9). IDs here start at REQ-101 so they never collide with the original REQ-001..REQ-072. A clause here that names an original REQ amends that original clause.

## Goals
- G-1: Every preflop fold gets visible feedback — a Correct lone preflop fold shows the check panel; a Minor or Major one opens the Hand Review and waits for Deal next hand, in 100% of scripted cases, with auto-open review on or off.
- G-2: Correct folds stay fast — the check panel is visible for 1.0 s and adds no wait before the next deal beyond the existing 1.5 s auto-deal.
- G-3: Card backs are easy to see at table size — Settings offers Logo / Blue / Green / Red, the default is Blue, and every face-down card uses the chosen back.

## Glossary
| Term | Definition |
|---|---|
| Lone preflop fold | A hand in which the user's first and only decision was Fold, made preflop. A fold forced by Leave table (original REQ-004.8) is not a decision and does not count. |
| Check panel | A square black panel with a green check mark, centred over the table, shown for 1.0 s after a Correct lone preflop fold. |
| Card back | The design drawn on every face-down card. |
| Cross-hatch back | A card back with a white border around a fine diagonal diamond lattice in Blue, Green or Red. |
| Logo back | The card back shipped in app v1.0.0 (TLH logo). |
| Grade | The advice verdict on one decision: Correct, Minor error or Major error (original REQ-043). |

## User classes and permissions
| User class | Can | Cannot |
|---|---|---|
| The player (single local user) | Change the card back; play hands and receive fold feedback | N/A — single-user offline app with no accounts or roles |

## Choose a card back

### REQ-101: Card back setting
- Type: Functional
- Area: Choose a card back
- Priority: Must
- Status: Confirmed
- Statement: The Settings screen shall offer a Card back choice of Logo, Blue, Green or Red, shown as card-back swatches, and shall save the choice as soon as the user selects a swatch.
- Clauses:
  - REQ-101.1: Settings shows a Card back setting with exactly four choices, in this order: Logo, Blue, Green, Red.
  - REQ-101.2: Each choice is shown as a small swatch drawn with the same art the table uses for that back, with its name (Logo, Blue, Green, Red) as visible text or accessible name.
  - REQ-101.3: The swatches form one radio group named "Card back"; exactly one is selected, and the selected one is marked by an outline and a check mark, not by colour alone.
  - REQ-101.4: Selecting a swatch saves the choice immediately, with no separate Save step, like the other settings (original REQ-050).
  - REQ-101.5: On a fresh install or after the user's data is cleared, the Card back is Blue.
  - REQ-101.6: A stored settings record saved before this change (no card back field) loads with Card back Blue, and its other settings keep their stored values.
  - REQ-101.7: The chosen Card back survives closing and reopening the app.
  - REQ-101.8: Each swatch's touch target is at least 44 × 44 CSS px.
  - REQ-101.9: A Card back change made from the Settings overlay during a session applies to face-down cards from the next screen update (original REQ-050.5).
  - REQ-101.10: The swatches can be reached and selected with the keyboard alone (Tab into the group, arrow keys to move, Space to select).
- Fit criterion: Playwright: fresh profile → Settings shows Blue selected; select Red → reload → Red still selected and table face-down cards are red cross-hatch; a stored record without the field → loads Blue with other values intact.
- Rationale: The logo back is too small to read (vision §1); G-3.
- Source: P-1; Q-3, Q-4, Q-6; clauses .3, .6–.10 proposed-by-Claude, confirmed Q-14
- Depends on: none

### REQ-102: Card back art
- Type: Functional
- Area: Choose a card back
- Priority: Must
- Status: Confirmed
- Statement: TLH Trainer shall draw every face-down card with the chosen card back, where the Blue, Green and Red backs are a white border around a fine diagonal diamond lattice in that colour.
- Clauses:
  - REQ-102.1: The Blue, Green and Red backs each have a white border on all four sides and, inside it, a diagonal diamond lattice: lighter lattice lines on a field of the chosen colour.
  - REQ-102.2: The lattice has 8 to 12 diamonds across the card's width and is the same pattern for all three colours; only the colour changes.
  - REQ-102.3: The pattern is left-right and top-bottom symmetrical.
  - REQ-102.4: The Logo choice draws the v1.0.0 logo back unchanged.
  - REQ-102.5: Every face-down card in the app (opponents' hole cards and any other face-down card) uses the chosen back; no screen keeps the old back.
  - REQ-102.6: A face-down card's accessible name stays "Face-down card" for every back.
  - REQ-102.7: The white border's contrast against the table felt is at least 3:1, so a Green back on green felt still shows a clear card edge.
  - REQ-102.8: The back art is original vector artwork (a generic lattice), not a copy of any commercial deck's back design, and adds no image download.
- Fit criterion: Unit/visual tests render each back at the smallest table card size and check border, lattice count and symmetry; a Playwright sweep finds no element with the old back art when Blue is chosen; contrast check on the border vs. felt ≥ 3:1.
- Rationale: A clear classic back at table size (G-3); original art avoids licensing questions.
- Source: P-1; Q-5; clauses .2, .3, .5–.8 proposed-by-Claude, confirmed Q-14
- Depends on: REQ-101

## Fold preflop and get feedback

### REQ-103: Check panel after a correct lone preflop fold
- Type: Functional
- Area: Fold preflop and get feedback
- Priority: Must
- Status: Confirmed
- Statement: When the user makes a lone preflop fold that is graded Correct, TLH Trainer shall show the check panel centred over the table for 1.0 s, starting at the moment of the fold.
- Clauses:
  - REQ-103.1: When the user's first decision of a hand is Fold, made preflop, and its grade is Correct, the check panel appears at the moment of the fold, before the bots finish the hand.
  - REQ-103.2: The check panel is square (equal width and height) with rounded corners, a black background, and a green check mark centred in it; it is centred horizontally and vertically over the table.
  - REQ-103.3: The check panel stays visible for 1.0 s (±0.1 s), then disappears.
  - REQ-103.4: The next hand is never dealt while the check panel is visible; apart from that the auto-deal timing is unchanged (dealt 1.5 s after the result, original REQ-024.3).
  - REQ-103.5: The check panel does not take keyboard focus and does not block clicks or taps on the controls beneath it.
  - REQ-103.6: When the check panel appears, a screen reader announces "Correct fold" through a polite live region.
  - REQ-103.7: When the operating system's reduce-motion setting is on, the check panel appears and disappears with no fade or scale animation.
  - REQ-103.8: The check panel behaves the same in cash games and Sit & Go, at Rapid and Realistic speed.
  - REQ-103.9: A Correct lone preflop fold made after viewing a hint still shows the check panel.
  - REQ-103.10: A fold forced by Leave table (original REQ-004.8) shows no check panel.
  - REQ-103.11: A hand in which the user made any decision other than a single preflop Fold shows no check panel.
  - REQ-103.12: While the Settings overlay is open, the check panel's 1.0 s timer is paused with the rest of play, and it resumes when the overlay closes (original REQ-050.8).
  - REQ-103.13: The check panel appears within 100 ms of the user's Fold click or key press.
- Fit criterion: Scripted hands with a seeded deck: user folds 7-2 offsuit preflop → check panel visible within 100 ms, gone at 1.0 ± 0.1 s, next hand dealt by the existing auto-deal; a forced Leave-table fold and a call-then-fold hand → no panel; with reduce-motion on, no animation; axe and live-region assertion pass.
- Rationale: Instant confirmation that a fast fold was right without slowing play (G-1, G-2).
- Source: P-2; Q-8, Q-9, Q-11, Q-13; clauses .5–.7, .9–.13 proposed-by-Claude, confirmed Q-15
- Depends on: none

### REQ-104: Review opens after a wrong lone preflop fold
- Type: Functional
- Area: Fold preflop and get feedback
- Priority: Must
- Status: Confirmed
- Statement: When the user makes a lone preflop fold that is graded Minor error or Major error, TLH Trainer shall open the Hand Review panel when the hand ends and shall wait for Deal next hand, whatever the auto-open review setting.
- Clauses:
  - REQ-104.1: When a lone preflop fold is graded Minor error or Major error, the Hand Review panel opens when the hand ends, with one entry for the fold showing its grade, advice and explanation.
  - REQ-104.2: The panel opens even when the "Open the Hand Review panel after every hand" setting is off.
  - REQ-104.3: The next hand waits for Deal next hand (original REQ-024.2); no auto-deal timer runs.
  - REQ-104.4: No check panel is shown for a Minor or Major lone preflop fold.
  - REQ-104.5: This amends original REQ-043.12 and REQ-024.3: the Hand Review is skipped only after a Correct lone preflop fold.
  - REQ-104.6: This amends original REQ-043.11: no grade summary badge is shown after a Correct lone preflop fold; after a wrong lone preflop fold the panel is open, so no badge is shown either.
  - REQ-104.7: A wrong lone preflop fold is counted in the session's error rates and leak statistics exactly as before; only what the table shows changes.
  - REQ-104.8: The same rule applies in cash games and Sit & Go, at Rapid and Realistic speed.
- Fit criterion: Seeded hand where the user folds pocket aces preflop → the review opens at hand end with a Major error entry, with auto-open on and off; no auto-deal until Deal next hand is clicked; Session Report error counts are unchanged compared with v1.0.0 for the same scripted session.
- Rationale: "If I fold pocket aces nothing is there to tell me how stupid that was" (P-2); G-1.
- Source: P-2; Q-7, Q-10, Q-13; clauses .5–.7 proposed-by-Claude, confirmed Q-15
- Depends on: none

## Non-functional requirements

### REQ-105: Practice speed is kept
- Type: NFR:Performance efficiency
- Area: Fold preflop and get feedback
- Priority: Should
- Status: Confirmed
- Statement: TLH Trainer shall keep at least 200 hands per hour playable at Rapid speed with the fold feedback in place.
- Clauses:
  - REQ-105.1: The existing opt-in throughput check (original REQ-024.6: 200 hands at Rapid with a scripted user folding every hand in under 60 minutes, auto-open off, every fold graded Correct) still passes.
- Fit criterion: The slow-test run of the 200-hand Rapid throughput check completes in under 60 minutes.
- Rationale: G-2; original G-5 practice volume. Slow checks stay opt-in, not in every CI push.
- Source: proposed-by-Claude, confirmed Q-16
- Depends on: REQ-103

<!-- NFR sweep: Reliability — N/A (no new failure modes beyond the settings record, covered by REQ-101.6). Security — N/A (single-user, offline, no new input surfaces or network). Usability/accessibility — REQ-101.3/.8/.10, REQ-103.5–.7. Maintainability — DoD. Compatibility — unchanged browsers (Chromium, WebKit) via DoD. Portability — N/A (no install change). Functional suitability — grading reuses the existing advice engine unchanged. Look & feel — REQ-102, REQ-103.2. Cultural/legal — REQ-102.8 (original art). Operational — ships with the normal GitHub Pages deploy. -->

## Definition of Done (applies to every story)
- Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors
- Coverage thresholds from the original baseline still hold
- Stories that add or change a screen: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-101.10] [REQ-103.6]
- No new network requests beyond the app's own files [REQ-102.8]
- Slow and timing checks stay opt-in (`npm run test:slow`), never in every CI push [REQ-105.1]
- CI workflow is green on the story's branch
- Story documentation is written and published to Backlog.md

## Out of scope
- S-1 "Double analysis on a river card": not a bug — two real river decisions (raise, then call of a re-raise). User chose to leave the review as it is (Q-1, Q-2).
- A check panel after longer hands where every decision was Correct (Q-9).
- A Settings switch to turn the check panel off (Q-12).

## Waiting room (deferred)
- A "Facing: …" context line on each Hand Review entry (offered for S-1, declined for now).
- An off switch for the check panel, if it proves tiresome.

## Assumptions
| ID | Assumption | Impact if wrong | Owner |
|---|---|---|---|
| A-1 | The fold's grade is available synchronously when the user folds, so REQ-103.13 (100 ms) is reachable | A visible delay before the check; a story would need to precompute the grade | Claude (verify in build) |
| A-2 | Showing the check at the moment of the fold adds no time per hand, because the existing 1.5 s auto-deal outlasts it | Rapid throughput drops; REQ-105 catches it | Claude |

## TBD register
| ID | Question | Owner | Blocking? |
|---|---|---|---|

## Change log
| Version | Date | Change | Approved by |
|---|---|---|---|
| 1.0 | 2026-12-12 | Initial baseline: REQ-101..REQ-105 (40 clauses) | User (G2) |
