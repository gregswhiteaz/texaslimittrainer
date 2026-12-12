---
id: TASK-12.7
title: Switch to a four-colour deck
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:47:00Z'
updated_date: '2026-12-12T21:05:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-12.3
  - TASK-3.5
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-266
parent_task_id: TASK-12
priority: medium
type: feature
ordinal: 162000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to switch the cards to a four-colour deck, so that I can tell suits apart at a glance when reading flushes.

Settings 'Deck colours': Two-colour (default) or Four-colour (storyboard shows it as a choice between the two). Four-colour: clubs green, diamonds blue, hearts red, spades black; two-colour: hearts and diamonds red, spades and clubs black. E03-S05 already renders both modes; this story wires the setting to every place cards are drawn (table and Hand Review panel). Saved at once, kept across launches; a mid-session change applies from the next screen update.

## Requirements covered
- REQ-050 (Should): Settings options — The Settings screen shall offer default speed, auto-open Hand Review, show opponent styles and four-colour deck, and each change shall take effect immediately and persist across launches.

Covers: REQ-050

Plan key: E12-S06 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a fresh install, When the Settings screen is shown, Then the four-colour deck is off (Two-colour selected) [REQ-050.4]
- [x] #2 Given the user turned the four-colour deck on, When the table and the Hand Review panel show a club and a diamond, Then the club is green and the diamond is blue [REQ-050.4]
- [x] #3 Given the four-colour deck is on, When the app is closed and relaunched, Then the setting is still on and cards are drawn in four colours [REQ-050.4]
- [x] #4 Given the four-colour deck is off and the overlay is opened during a hand, When the user turns it on and closes the overlay, Then the user's hole cards and board are redrawn in four colours in the same hand [REQ-050.4, REQ-050.5]
- [x] #5 Given the Deck colours setting is changed, When cards render anywhere in the app, Then DeckColoursContext at the app root provides the saved choice to every PlayingCard
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [x] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors [REQ-059.1, REQ-059.4]
- [x] #3 The golden-spot suite passes 100% (applies from the story that creates the suite, E07-S14, onward) [REQ-039.4]
- [x] #4 Coverage thresholds hold: >= 90% engine/bots/advice/statistics, >= 70% overall [REQ-059.3]
- [x] #5 Engine, bots, advice and statistics code imports no UI or browser-only code [REQ-059.2]
- [x] #6 Stories that touch the engine, bots or advice: a 10,000-hand playtest reports zero invariant violations (applies once the playtest runner exists, E01-S07, onward) [REQ-056.1]
- [x] #7 Stories that add or change a screen: Playwright test of the screen flow in Chromium and WebKit, and axe reports zero serious or critical violations (axe tooling is provisioned in the toolchain story E01-S01) [REQ-057.1]
- [x] #8 No new network requests beyond the app's own files [REQ-058.1]
- [x] #9 Strategy-content stories: text is original and every chart, range or golden spot carries its justification [REQ-061.2]
- [x] #10 CI workflow is green on the story's branch (applies once the CI story E01-S02 is done; E01-S01 instead passes the same checks locally) [REQ-064.2]
- [x] #11 Story documentation is written and published to Backlog.md
- [x] #12 Stories that add a screen or dialog: once the offline service worker exists (E13-S07), the screen works with the network disabled
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Deck colours radio group (Two-colour default / Four-colour) first in Settings Display, shared by Settings screen and in-table overlay
2. Save via existing fourColourDeck field (no storage change)
3. App provides DeckColoursContext from saved choice; table and Hand Review cards follow it, overlay change redraws current hand
4. Locked edits D-5 (Q-1): settings.spec control list/Tab order, default-speed radio count scope, overlay input count 4->6
5. Acceptance + e2e tests, docs

Full spec: doit/TASK-12.7/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-3.5 follow-up (doc-20).

Deviation Q-2 (auto-accepted): D-5(2) locked edit counts 'name="default-speed"' (=2) because React SSR orders name after disabled; same intent.

Build: Deck colours radios (Two-colour default / Four-colour) first in Settings Display; App provides DeckColoursContext so table + Hand Review cards follow it, overlay change redraws current hand. Locked edits Q-1 (3) + Q-2 wording deviation. Gate PASS (8 files; 871 lines vs 560 budget warn — mostly App.tsx re-indent).

Step 6a: no follow-up tasks. deck= scan / faces() regex hardening is a minor test-quality gap (guard works for every current call site) — below the value bar.

TASK-14.3 (Q-1, autopilot): locked tests unlocked to add cardBack: 'blue' to Settings literals / expected records; no assertion removed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added a Deck colours radio group (Two-colour default, Four-colour) first in Settings Display, shared with the Table overlay. It writes the existing fourColourDeck field. App wraps every screen in DeckColoursContext.Provider, so all cards (table, board, results, Hand Review) follow the saved choice and the current hand redraws when it changes in the overlay. Verified: judge round 1 PASS on 12 of 12 items, npm test 1941 passed, Chromium and WebKit e2e passed, CI green. Review for you: assumptions A-1 to A-4, and the auto-accepted Q-1 (three locked-test edits) and Q-2 (D-5 (2) wording amended because of React SSR attribute order). Follow-up: harden the PlayingCard deck= scan regex in the new test (two NITs plus judge LOW). Changed lines 871 vs budget 560, mostly the App.tsx re-indent.
<!-- SECTION:FINAL_SUMMARY:END -->
