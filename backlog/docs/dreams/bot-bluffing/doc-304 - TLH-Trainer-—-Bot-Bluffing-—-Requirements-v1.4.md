---
id: doc-304
title: TLH Trainer — Bot Bluffing — Requirements v1.4
type: specification
created_date: '2026-12-14T16:10:00Z'
updated_date: '2026-12-15T17:18:00Z'
tags:
  - dream-bot-bluffing
---
# Requirements: TLH Trainer — Bot Bluffing

Baseline: v1.4 APPROVED by user on 2026-12-15 (v1.0–v1.3 approved 2026-12-14)
Dream slug: bot-bluffing   ·   Vision: dreams/bot-bluffing/vision.md
Builds on: dreams/limit-holdem-trainer/requirements.md (baseline v1.9) and dreams/tlh-fixes-and-prefs/requirements.md (v1.0). IDs here start at REQ-110 so they never collide with REQ-001..REQ-072 or REQ-101..REQ-105. A clause here that names an original REQ amends that original clause.

## Goals
- G-1: Bluffs follow limit hold'em math — in a seeded 100,000-hand 6-max playtest, TAG's river bluffs are 8–20% of its river bets, close to the balanced share of 1 ÷ (P + 2).
- G-2: Bluffs are chosen, not random — 100% of bot bluffs in a playtest audit meet the opponent-count, hand-class and bluff-type conditions of REQ-110.
- G-3: Bluffs are rational — across a seeded all-TAG 100,000-hand playtest, the share of TAG pure bluffs that win without a showdown is at least the mean break-even fold rate of those bets.
- G-4: Styles keep their identity — every REQ-027 band still holds in the 100,000-hand Mixed playtest, and each style meets its bluff profile (REQ-111).
- G-5: The advice stays right — hints and grades include the balanced bluff share when an opponent bets, and an advice-following seat's river calls against bot bets break even or better.
- G-6: The user learns from bluffs — every bot bluff shown at showdown is labelled in the review, and every river decision where the user faced a bet carries the bluff-catching tip, in 100% of scripted cases.

## Glossary
| Term | Definition |
|---|---|
| Value decision | The move a bot's style makes today (v1.1.0): the advice engine's move plus the style's existing deviations, without any bluff rule. |
| Bluff | A bot bet or raise that one of the bluff rules of REQ-110 chose where the bot's value decision was check, call or fold. |
| Pure bluff | A bluff with an Air hand: a continuation-bet bluff or a river bluff. |
| Semi-bluff | A bluff with a Draw hand on the flop or turn. |
| Continuation bet (c-bet) | A flop bet by the player who made the last preflop raise, when no one has bet the flop before them. |
| River bluff | A river bet with an Air hand, which includes a missed draw. |
| Hand class | Strong, Pair, Draw or Air, as defined by the range model (original REQ-035.5, docs/advice/range-model.md) on the current board. |
| Missed draw | A hand that is Draw class on the river: four to a flush or an open-ended four-card run that did not complete. |
| Live opponents | Players still in the hand other than the bot itself. |
| P (pot in bets) | The pot before the bet in question, divided by that street's bet size. |
| Break-even fold rate | bet ÷ (pot + bet): how often a bluff must win at once to break even. |
| Balanced bluff share | 1 ÷ (P + 2): the share of a bettor's betting range that is bluffs when a caller is indifferent. |
| Fold share | The share of the combinations in an opponent's current action-based range (typical-player basis) that are Air, or Air or Draw on the river. |
| Scare card | A turn or river card that puts three of one suit on the board, makes four ranks within a five-rank window, or is an ace or king higher than every earlier board card. |
| Bluff label | The review line that names a bot's bluff after its cards were shown at showdown. |
| Bluff-catching tip | The review line on a river decision that gives the bettor's break-even fold rate and the share of bluffs a call needs. |

## User classes and permissions
| User class | Can | Cannot |
|---|---|---|
| The player (single local user) | Play against bluffing bots, see hints and grades that include bluffs, read bluff labels and tips in the review | Turn bot bluffing off (Q-7); see a bot's cards that were not shown at showdown (original REQ-043.6) |

## Play against bots that bluff

### REQ-110: Bluff rules
- Type: Business rule
- Area: Play against bots that bluff
- Priority: Must
- Status: Confirmed
- Statement: When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.
- Clauses:
  - REQ-110.1: The only bluff types are the continuation-bet bluff (flop, the bot made the last preflop raise, no one has bet the flop yet, hand class Air), the semi-bluff (flop or turn, hand class Draw, a bet when no one has bet or a raise of a single bet) and the river bluff (river, no one has bet the river yet, hand class Air or Draw).
  - REQ-110.2: A bot never makes a check-raise bluff: having checked on a street, it does not bet or raise as a bluff later on that street.
  - REQ-110.3: A bot bluffs only with at most 2 live opponents; the Maniac bluffs with at most 3 (REQ-111.3).
  - REQ-110.4: A bot makes a pure bluff only when the estimated fold chance, the product of the fold shares of its live opponents (each opponent's current range as the bot's typical-player range model narrows it), is at least the bet's break-even fold rate; semi-bluffs have no fold-chance condition. Exception: the Maniac's river bluffs and continuation bets have no fold-chance condition (user decision Q-25, 2026-12-15).
  - REQ-110.5: A bluff never replaces a value decision of bet or raise, and a bot never folds or calls because of a bluff rule.
  - REQ-110.6: Each bluff rule's probability per style is authored data in that style's data file, with a written justification for each value, in the same way as the existing style deviations.
  - REQ-110.7: A scare card on the turn or river and acting last on the street (no live player acts after the bot on that street, whether checked to or facing a bet; v1.3, Q-23) each raise a rule's probability by a factor authored in the style file, with its justification; each factor is at least 1, and when both apply they multiply, with the result capped at a probability of 1 (v1.2, Q-21).
  - REQ-110.8: Whether a bot bluffs is drawn from the bot's seeded generator (original REQ-028.1), so replaying a hand with the same replay code and user actions reproduces every bluff (original REQ-028.2).
  - REQ-110.9: Bluff rules read only the bot's view of the hand and the typical-player range model; they never read observed statistics or anything carried between hands (original REQ-029.2, REQ-029.3).
  - REQ-110.10: Bluffs apply in cash games and Sit & Go, at every table size from heads-up to full ring, with no setting to turn them off.
  - REQ-110.11: The playtest harness records, for every bot bet and raise, whether it was a value decision or which bluff rule made it; this record never reaches the advice engine, the hand record or the user interface.
  - REQ-110.12: A replay code from v1.1.0 or earlier deals the same cards; bot actions can differ, and stored hand records and statistics are unchanged.
- Fit criterion: A seeded 100,000-hand Mixed 6-max playtest audit finds 100% of recorded bluffs meeting .1–.5; unit tests at the conditions' edges (2 vs 3 opponents, fold chance just above and below break-even, check then bet on one street); a replay test over 1,000 hands reproduces every bot action.
- Rationale: G-1, G-2; Q-1, Q-2, Q-8, Q-12. Limit math: bluff only where folds are likely enough to pay.
- Source: Q-1, Q-2, Q-6, Q-8, Q-12; conditions proposed-by-Claude, confirmed Q-13..Q-16
- Depends on: none

### REQ-111: Style bluff profiles
- Type: Business rule
- Area: Play against bots that bluff
- Priority: Must
- Status: Confirmed
- Statement: In seeded headless playtests, each bot style shall bluff according to its profile, measured against the bands below.
- Clauses:
  - REQ-111.1: TAG uses all three bluff types; in a 100,000-hand all-TAG 6-max playtest its river bluffs are 8–20% of its river bets, and it continuation-bets (value and bluff together) on 60–80% of the flops where it made the last preflop raise, has exactly one live opponent and no one has bet the flop before its turn (v1.2, Q-21).
  - REQ-111.2: The Rock makes only semi-bluffs, and only by betting (never by raising); it makes no continuation-bet or river bluffs.
  - REQ-111.3: The Maniac uses all three bluff types with up to 3 live opponents; its river bluffs are 25–50% of its river bets and its heads-up continuation-bet rate is 80–95%, measured in the 100,000-hand Mixed 6-max playtest.
  - REQ-111.4: The Maniac's postflop "check, bet instead" deviation (probability 0.6, any hand) is removed; its other deviations are unchanged.
  - REQ-111.5: The Calling station never bluffs: 0 bluffs in the 100,000-hand Mixed 6-max playtest.
  - REQ-111.6: Every REQ-027 band (VPIP, PFR, aggression) still holds in the 100,000-hand Mixed 6-max playtest.
  - REQ-111.7: TAG strength still holds: REQ-030.1 and REQ-030.3 pass.
  - REQ-111.8: The playtest CLI reports, per style, the count of each bluff type, the river bluff share, the heads-up continuation-bet rate, the share of pure bluffs that won without a showdown and the mean break-even fold rate of those bluffs; `--check-styles` exits with failure when a REQ-111 band is missed.
- Fit criterion: `npm run playtest -- --hands 100000 --lineup mixed --size 6 --check-styles` exits 0 and prints the REQ-111.8 figures; the all-TAG run meets REQ-111.1.
- Rationale: G-1, G-4; Q-5, Q-6, Q-9.
- Source: Q-5, Q-6, Q-9; report figures proposed-by-Claude, confirmed Q-13..Q-16
- Depends on: REQ-110

### REQ-112: Bluffs are profitable
- Type: Business rule
- Area: Play against bots that bluff
- Priority: Should
- Status: Confirmed
- Statement: In a seeded 100,000-hand all-TAG 6-max playtest, TAG's pure bluffs shall win without a showdown at least as often as the mean break-even fold rate of those bluffs.
- Clauses:
  - REQ-112.1: TAG pure bluffs' win-without-showdown share ≥ the mean break-even fold rate of those bets, all-TAG 6-max, 100,000 hands.
  - REQ-112.2: The same two figures are reported for the Mixed line-up with no pass bar.
- Fit criterion: The all-TAG playtest prints both figures and exits 0 only when .1 holds.
- Rationale: G-3; a bluff that loses money teaches nothing true.
- Source: proposed-by-Claude, confirmed Q-13..Q-16
- Depends on: REQ-111

## Hints and grades account for bluffs

### REQ-113: Range model includes bluffs
- Type: Business rule
- Area: Hints and grades account for bluffs
- Priority: Must
- Status: Confirmed
- Statement: When the range model narrows an opponent's range for a bet, it shall keep the balanced bluff share of Air hands alongside the classes it keeps today.
- Clauses:
  - REQ-113.1: On the flop and turn, a bet keeps Strong, Pair and Draw (original REQ-035.5) plus a = ⌊k ÷ (P + 1)⌋ Air combinations, where k is the number of Strong, Pair and Draw combinations kept and P is the pot in bets before that bet, so Air makes up 1 ÷ (P + 2) of the result; a fractional P is used as is, with no rounding before the floor (v1.1, Q-20).
  - REQ-113.2: On the river, a bet keeps Strong and Pair plus a = ⌊k ÷ (P + 1)⌋ Air and Draw combinations together, where k is the number of Strong and Pair combinations kept.
  - REQ-113.3: The bluff combinations kept are chosen in a fixed order, lowest showdown value first (lower high card first, then lower second card, then a fixed suit order; v1.1, Q-20), so the same decision always gets the same advice (original REQ-036).
  - REQ-113.4: When the range has too few Air (or, on the river, Air and Draw) combinations, all of them are kept and no other class is added.
  - REQ-113.5: Narrowing for check, call and raise is unchanged (original REQ-035.5).
  - REQ-113.6: The rule applies to both the typical-player and the observed basis, and never reads a bot's style or settings (original REQ-035.3).
  - REQ-113.7: Bots and hints use the same narrowing (bots on the typical-player basis only).
  - REQ-113.8: This amends original REQ-035.5 (bet row) and the "they never bluff" note in docs/advice/postflop-rules.md; docs/advice/range-model.md documents the new rule with a worked example.
- Fit criterion: Unit tests: a flop bet with P = 3 keeps ⌊k ÷ 4⌋ Air combos chosen lowest first; a river bet drops all but the balanced share of missed draws; identical views give identical ranges.
- Rationale: G-5; Q-3, Q-10. Without it the hints tell the user to fold to bluffs.
- Source: Q-3, Q-10; rounding and order proposed-by-Claude, confirmed Q-13..Q-16
- Depends on: none

### REQ-114: Advice regression and calling results
- Type: Business rule
- Area: Hints and grades account for bluffs
- Priority: Must
- Status: Confirmed
- Statement: When the range model changes, the project shall re-check the golden-spot suite and the grading rules, and an advice-following seat's river calls against bot bets shall break even or better.
- Clauses:
  - REQ-114.1: The golden-spot suite (original REQ-039) passes at 100%; each spot whose expected answer changes because of REQ-113 is re-pinned with a one-line reason, and the list of changed spots is recorded in the story document.
  - REQ-114.2: The grading rules (original REQ-038) are unchanged.
  - REQ-114.3: In a seeded 100,000-hand Mixed 6-max playtest with one advice-following seat, that seat's river calls of a bot bet or raise have a mean result of at least 0 big bets per call, where a call's result is the seat's net chips from that call to the end of the hand (v1.2, Q-21), reported with a 95% confidence interval.
- Fit criterion: `npm test` golden-spot suite passes; the playtest prints the river-call figure and exits 0 when the mean ≥ 0.
- Rationale: G-5; changing the range model moves answers, and every moved answer must be justified.
- Source: proposed-by-Claude, confirmed Q-13..Q-16
- Depends on: REQ-113, REQ-111

## Review the hand

### REQ-115: Bluff label at showdown
- Type: Functional
- Area: Review the hand
- Priority: Must
- Status: Confirmed
- Statement: When a hand reaches showdown and a bot whose cards are shown bet or raised on a street while its hand was Air or Draw on that street's board, the Hand Review panel shall show one bluff label for that bot.
- Clauses:
  - REQ-115.1: The label is computed only from the shown cards, the board and the public actions, with the range model's hand classes; it never reads the bot's style or the harness record of REQ-110.11.
  - REQ-115.2: It names the latest street on which the bot bet or raised with Air or Draw.
  - REQ-115.3: Text, Air on any street: "<Name> bluffed the <street> with <description>." Draw on the flop or turn: "<Name> semi-bluffed the <street> with <description>." Draw on the river: "<Name> bluffed the river with a missed <flush draw|straight draw|flush and straight draw>."
  - REQ-115.4: <description> is "a flush draw", "a straight draw" or "a flush and straight draw" for Draw, and "<rank> high" (e.g. "queen high") for Air, where <rank> is the higher of the bot's two hole cards (v1.1, Q-17).
  - REQ-115.5: A label appears only for a bot whose cards were shown at showdown (original REQ-043.6); folded and mucked hands get no label, and the user's own hands are never labelled.
  - REQ-115.6: The label appears in the Hand Review panel directly below the "Shown at showdown" list (v1.1, Q-18), one line per labelled bot, in seat order, as plain text a screen reader reads.
  - REQ-115.7: A bot that bet or raised only with Strong or Pair hands gets no label.
- Fit criterion: Scripted hands: a bot bets the river with Q♥9♥ on a board with no flush, and the cards are shown → "Ben bluffed the river with a missed flush draw."; a value bet shown down → no label; the user folds to a bluff → no label; axe passes.
- Rationale: G-6; Q-4. The user sees that bluffs happen and what they look like.
- Source: Q-4; text and rules proposed-by-Claude, confirmed Q-13..Q-16
- Depends on: none

### REQ-116: Bluff-catching tip on river decisions
- Type: Functional
- Area: Review the hand
- Priority: Should
- Status: Confirmed
- Statement: When the user faced a bet or raise on the river, the review entry for that decision shall show the bluff-catching tip.
- Clauses:
  - REQ-116.1: The tip appears on the review entry for a river decision in which the user owed chips, whether the user called, folded or raised.
  - REQ-116.2: Text: "Bluff check: <Name>'s $<b> <bet|raise> into $<P> must make you fold <f>% of the time (1 in <n>). Calling $<c> to win $<w> pays if <Name> is bluffing at least <r>% of the time (1 in <m>)."
  - REQ-116.3: f = b ÷ (P + b), where b is the chips the bettor put in with that bet or raise (for a raise, the raise-to amount minus the raiser's earlier chips on the river) and P is the pot before that action, including earlier river bets (v1.1, Q-19); w is the pot when the user acts, the bet or raise included, and r = c ÷ (w + c), the required equity already shown (original REQ-033), where c is the amount the user owed; percentages have one decimal place and "1 in n" is rounded to the nearest whole number, halves up (v1.1, Q-20).
  - REQ-116.4: <Name> is the last player who bet or raised on the river.
  - REQ-116.5: No tip is shown on flop or turn decisions, or on river decisions where the user owed nothing.
  - REQ-116.8: Amounts in the tip use the same unit as the rest of the Hand Review: dollars in cash games, chips in Sit & Go, formatted as other review amounts (v1.3, Q-22).
  - REQ-116.6: The tip is a separate line after the explanation, so the three-sentence limit (original REQ-037.1) still holds for the explanation.
  - REQ-116.7: The tip uses only public amounts and never states whether the bettor was bluffing.
- Fit criterion: Scripted river spots (call, fold, raise; bet only, bet and raise) show the tip with numbers matching the formulas; flop and turn entries and river checks show none.
- Rationale: G-6; Q-4, Q-11. On the river a call beats only bluffs, so the numbers are exact.
- Source: Q-4, Q-11; text proposed-by-Claude, confirmed Q-13..Q-16
- Depends on: none

## Non-functional requirements

### REQ-117: Bot and hint speed kept
- Type: NFR:Performance efficiency
- Area: Non-functional
- Priority: Should
- Status: Confirmed
- Statement: TLH Trainer shall keep the original response times and playtest speed with the bluff rules and the new range narrowing in place.
- Clauses:
  - REQ-117.1: A bot decision, including the bluff rules, is computed in at most 100 ms at the 95th percentile (original REQ-055.3).
  - REQ-117.2: The hint card is shown within 1.0 s at the 95th percentile (original REQ-055.1).
  - REQ-117.3: The 100,000-hand Mixed 6-max playtest takes at most 20% longer than on v1.1.0 on the same machine.
  - REQ-117.4: These timing checks run in the opt-in slow group, never in every CI push.
- Fit criterion: The slow timing run reports p95 bot-decision and hint times within bounds and the playtest runtime ratio ≤ 1.20.
- Rationale: Practice volume (original G-5); the fold-chance check adds range work per decision.
- Source: proposed-by-Claude, confirmed Q-13..Q-16
- Depends on: REQ-110, REQ-113

<!-- NFR sweep: Reliability — determinism kept by REQ-110.8, REQ-113.3. Security — N/A (offline, no new input surface or network). Usability/accessibility — REQ-115.6, DoD axe check. Maintainability — authored, justified style data (REQ-110.6); docs updated (REQ-113.8). Compatibility — unchanged browsers via DoD. Portability — N/A. Data — no stored format changes (REQ-110.11, REQ-110.12). Legal/cultural — N/A. Operational — ships with the normal GitHub Pages deploy. -->

## Definition of Done (applies to every story)
- Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- Coverage thresholds from the original baseline still hold
- 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- No new network requests and no stored data format change [REQ-110.12]
- CI workflow is green on the story's branch
- Story documentation is written and published to Backlog.md

## Out of scope
- Check-raise bluffs (Q-1).
- Bots adapting their bluffing to the user's habits (Q-2; original REQ-029 stays).
- Advice that reads each bot's style for bluff-catching (Q-3).
- A Settings switch to turn bot bluffing off (Q-7).
- Exact replay of v1.1.0-and-earlier replay codes (Q-12).

## Waiting room (deferred)
- Bluff statistics on the Statistics screen (how often the user caught or folded to a bluff) (Q-4).
- Advice that recommends the user bluff (Q-4).

## Assumptions
| ID | Assumption | Impact if wrong | Owner |
|---|---|---|---|
| A-1 | Bluffs can be layered on each style's value decision and re-tuned through the authored probabilities so the REQ-027 bands still hold | Style bands need wider re-tuning; REQ-111.6 catches it | Claude (verify in playtests) |
| A-2 | Fold shares from the existing typical-player range model are a good enough fold-chance estimate | Bluff selection is cruder than planned; REQ-112 measures it | Claude |
| A-3 | Keeping the balanced bluff share in bet ranges moves only a small number of golden spots, each justified | Larger advice shifts; REQ-114 lists every change | Claude |
| A-4 | The extra range work stays inside the 100 ms bot and 1.0 s hint budgets | Speed regressions; REQ-117 catches them | Claude (measure) |

## TBD register
| ID | Question | Owner | Blocking? |
|---|---|---|---|

## Change log
| Version | Date | Change | Approved by |
|---|---|---|---|
| 1.0 | 2026-12-14 | Initial baseline: REQ-110..REQ-117 (51 clauses) | User (G2) |
| 1.1 | 2026-12-14 | Weaver clarifications: REQ-115.4 rank = higher hole card; REQ-115.6 placement below "Shown at showdown"; REQ-116.3 raise amount, w, rounding; REQ-113.1 fractional P; REQ-113.3 tie order (Q-17..Q-20) | User |
| 1.2 | 2026-12-14 | Weaver clarifications: REQ-111.1 c-bet denominator; REQ-110.7 factor combination; REQ-114.3 call result definition (Q-21) | User |
| 1.3 | 2026-12-14 | Judge round 1: REQ-116.8 tip unit (Q-22); REQ-110.7 acting-last definition (Q-23) | User |
| 1.4 | 2026-12-15 | REQ-110.4: Maniac river bluffs and continuation bets exempt from the fold-chance condition; no Maniac settings met REQ-111 under it (TASK-16.8, Q-25) | User |
