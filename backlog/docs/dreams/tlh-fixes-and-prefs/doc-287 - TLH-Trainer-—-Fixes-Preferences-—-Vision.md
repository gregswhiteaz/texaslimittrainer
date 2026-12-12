---
id: doc-287
title: TLH Trainer — Fixes & Preferences — Vision
type: specification
created_date: '2026-12-12T17:43:00Z'
updated_date: '2026-12-12T17:43:00Z'
tags:
  - dream-tlh-fixes-and-prefs
---
# Vision: TLH Trainer — Fixes & Preferences

Status: APPROVED by user on 2026-12-12
Dream slug: tlh-fixes-and-prefs
Builds on: dreams/limit-holdem-trainer (requirements baseline v1.9, app v1.0.0, live on GitHub Pages)

## 1. Problem and purpose
- The problem, in the user's words: "The logo is too small to see well." / "When I fold a hand because it's trash, it speeds to the next hand, which is great. But I get no indication whether or not what I did was right. If I fold pocket aces nothing is there to tell me how stupid that was."
- Why it matters / why now: the trainer is finished and in daily use, and these are the first rough edges found in real play. Preflop folds are the most common decision in Limit Hold'em, and today they are the only decisions that get no feedback, so a whole class of mistakes goes unnoticed.
- What happens today: card backs show the small TLH logo. A hand whose only user move is a preflop fold skips the review by design (REQ-043.12), so a correct fold and a folded pair of aces look the same.

## 2. Goals (measurable user outcomes)
- G-1: Every preflop fold gets visible feedback. Measured by: in a scripted hand where the user only folds preflop, a Correct fold shows the green check panel, and a Minor or Major fold opens the review and waits for Deal Next Hand. 100% of cases, auto-open setting on or off.
- G-2: Correct folds stay fast. Measured by: the check panel is visible for about 1 s, then the next hand deals with no click needed.
- G-3: Card backs are easy to see at table size. Measured by: Settings offers Logo / Blue / Green / Red, defaults to Blue cross-hatch, and every face-down card in the app uses the chosen back.

## 3. Stakeholders and user classes
| User class | Description | Goals | Skill level | Frequency of use | Priority |
|---|---|---|---|---|---|
| The player (owner) | Single user training Limit Hold'em on desktop (Dock app / Pages) and possibly phone | Learn from every decision without slowing play | Intermediate player, non-developer | Regular sessions | Primary |

## 4. Core experience
- The "magic moment": you toss a junk hand and a crisp green check flashes in the centre of the table before the next deal. You fold aces by mistake and the game stops to show you why.
- Top user activities in journey order (story-map backbone):
  1. Choose a card back in Settings
  2. Play hands and fold preflop, getting instant feedback

## 5. Scope
- In scope (this release):
  - P-1 Card-back setting: Logo / Blue / Green / Red. Cross-hatch = white border + fine diagonal diamond lattice. Default Blue. Small card-swatch picker in Settings that saves at once. Applies to every face-down card.
  - P-2 Fold feedback for hands whose only user move is a preflop fold: Correct → a square, symmetrical black panel with a green check, centred on the table, about 1 s, then the next hand deals. Minor or Major error → the hand review opens and waits for Deal Next Hand, even with auto-open review off.
- Later releases: none named.
- Explicitly NOT in scope:
  - S-1 "Double analysis on a river card": not a bug. The user raised, was re-raised and called, so these were two real decisions. The user chose to leave the review as it is (Q-1, Q-2).
  - A check panel for longer all-correct hands (Q-9: only lone preflop folds).
- Waiting room: a "Facing: …" context line in review entries (offered for S-1, declined for now).

## 6. Platform and form
- The existing app: single-user offline React/Vite PWA in TypeScript. Desktop and phone layouts, Dock install and GitHub Pages. No accounts.

## 7. Constraints
- Must fit the existing stack, theme and test discipline (Vitest + fast-check, Playwright e2e, ~4 min CI). Slow checks stay opt-in.
- A new setting must be added to the stored settings record without breaking existing stored settings. Older records without the field read as the default.
- Card-back art must be original (a generic lattice), not a copy of any commercial deck's design.
- Amends original requirements REQ-043.12/.13 (preflop-fold review skip) and REQ-050 (Settings options).

## 8. Glossary seeds
| Term | Meaning |
|---|---|
| Lone preflop fold | A hand in which the user's only decision was to fold preflop; today it skips the review |
| Check panel | The square black panel with a green check, shown centred for about 1 s after a Correct lone preflop fold |
| Card back | The design drawn on every face-down card |
| Cross-hatch back | A white-bordered card back with a fine diagonal diamond lattice in Blue, Green or Red |

## 9. Assumptions (falsifiable)
| ID | Assumption | Impact if wrong | Owner |
|---|---|---|---|
| A-1 | The fold's grade is known as soon as the user folds, so the panel or review can follow at once | A visible delay before the feedback | Claude (verify in build) |
| A-2 | About 1 s per correct fold is acceptable even though most hands are quick folds (~70–80% of hands for tight play, so ~1 min extra per 100 hands) | The feedback feels like a drag and gets turned off | User |
| A-3 | Behaviour is the same in cash games and Sit & Go, at both Rapid and Realistic speed | Mode-specific surprises | User (confirm in Solidify) |

## 10. Risks and open questions
| ID | Risk / question | Mitigation / next step |
|---|---|---|
| R-1 | The check panel gets tiresome over long sessions | Keep it at ~1 s. Ask in Solidify whether Settings should let you turn the check off |
| R-2 | Screen-reader and reduced-motion users miss or dislike a flash | Announce "Correct fold" politely to screen readers. With reduced motion, show and hide with no fade |
| R-3 | Pressing a key or clicking during the 1 s panel | Decide in Solidify: a click skips the panel, or input is ignored until the deal |
| R-4 | The Settings overlay opened during the panel | It follows REQ-050.8: play freezes, including the panel timer |

## 11. Needs vs. proposed solutions
| The user proposed… | The underlying need is… |
|---|---|
| Green check on a black panel, centred | Unmissable confirmation that a fast fold was right, without slowing play |
| Open the hand analysis when the fold was wrong | Never let a costly preflop mistake pass unnoticed |
| Classic cross-hatch back in Blue/Green/Red | Face-down cards that read clearly at small sizes |

## Divergent explorations performed
- Pre-mortem ("a month later the user turned this off — why?") → the 1 s check on most hands adds up (A-2, R-1). Raised whether to offer an off switch, and whether input during the panel should skip it (R-3).
- Stakeholder round table (desktop player, phone player, screen-reader / reduced-motion user) → swatches need touch-sized targets, the check needs a polite announcement and a no-motion form (R-2), and a Green back on green felt has the weakest contrast, so it needs a border.
