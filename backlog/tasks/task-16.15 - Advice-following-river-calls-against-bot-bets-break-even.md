---
id: TASK-16.15
title: Advice-following river calls against bot bets break even
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-16T05:16:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies:
  - TASK-16.9
  - TASK-16.8
  - TASK-16.14
  - TASK-16.7
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
parent_task_id: TASK-16
priority: high
type: feature
ordinal: 21000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want the advice to call river bets only when calling pays against bluffing bots, so that I can trust a river call the hint recommends.

REQ-114.3 (v1.2): in a seeded 100,000-hand Mixed 6-max playtest with one advice-following seat (seat 1 plays the hint's recommended move: no bluffs, no style deviations), that seat's river calls of a bot bet or raise have a mean result of at least 0 big bets per call, reported with a 95% confidence interval. Result of a call = the seat's net chips from that call to the end of the hand (chips won at the end minus the chips put in from that call on; chips put in earlier are not counted), in big bets. A new CLI flag `--check-river-calls` makes seat 1 follow the advice and prints and checks the figure; the run exits 0 when the mean >= 0.

## Requirements covered
- REQ-114 (Must): Advice regression and calling results — When the range model changes, the project shall re-check the golden-spot suite and the grading rules, and an advice-following seat's river calls against bot bets shall break even or better.

Covers: REQ-114

## Notes
Today seat 1 plays seededTagPolicy (TAG), which will bluff after E01-S01; the advice-following seat needs its own policy (recommend() on the hint's options). If the mean is below 0, the fix belongs in the advice or the bluff tuning, with the finding recorded.

Plan key: E01-S15 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given `npm run playtest -- --hands 100000 --lineup mixed --size 6 --check-river-calls` (seat 1 follows the advice), When it finishes, Then it prints the number of seat 1's river calls of a bot bet or raise, their mean result in big bets per call with a 95% confidence interval, the mean is at least 0, and it exits 0 [REQ-114.3]
- [ ] #2 Given river-call results with a mean of -0.01 big bets per call, When the check judges them, Then it prints a REQ-114.3 failure line and exits 1 [REQ-114.3]
- [ ] #3 Given a hand in which seat 1 calls a bot's flop bet, then bets the river, is raised by a bot and calls the raise, When calls are counted, Then only the river call of the bot's raise counts; and in another hand seat 1's call of a bot's river bet counts [REQ-114.3]
- [ ] #4 Given a $10/$20 hand in which seat 1 calls a bot's $20 river raise and wins a $200 pot at showdown, and another in which it calls a bot's $20 river bet and loses, When results are computed, Then they are +9.0 big bets ((200 - 20) / 20) and -1.0 big bets [REQ-114.3]
- [ ] #5 Given the advice-following seat, When it acts in a spot where the TAG bluff rules would bet, Then it plays the advice's recommended move [REQ-114.3]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [ ] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [ ] #3 Coverage thresholds from the original baseline still hold
- [ ] #4 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [ ] #5 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [ ] #6 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [ ] #7 No new network requests and no stored data format change [REQ-110.12]
- [ ] #8 CI workflow is green on the story's branch
- [ ] #9 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. New src/playtest/river-calls.ts: seat-1 advice-following userPolicy (recommend() on the hint's options with the observed snapshot), per-call results (net chips from the call to end of hand, in big bets), summary with mean and 95% CI (mean ± 1.96·s/√n), report lines.
2. cli.ts: --check-river-calls flag (needs --lineup; errors for duplicates and --replay-code); prints the River calls line and River call check line; exit 1 when the mean is below 0 or there are no calls; USAGE and help (Q-1 auto-accepted).
3. Tests: fast 600-hand acceptance test, call-counting and result unit tests (AC#3/#4), failure formatter (AC#2), advice-vs-bluff spot test (AC#5), no change without the flag. No new 100k test.
4. Docs: docs/advice/river-calls.md.

Full spec: doit/TASK-16.15/spec.md
<!-- SECTION:PLAN:END -->
