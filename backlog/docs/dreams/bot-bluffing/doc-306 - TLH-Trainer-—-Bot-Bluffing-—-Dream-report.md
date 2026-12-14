---
id: doc-306
title: TLH Trainer — Bot Bluffing — Dream report
type: specification
created_date: '2026-12-14T16:36:00Z'
updated_date: '2026-12-14T16:36:00Z'
tags:
  - dream-bot-bluffing
---
# Dream report: TLH Trainer — Bot Bluffing
2026-12-14 · Requirements baseline v1.3 approved 2026-12-14 · Final judge verdict PASS after 2 round(s)

## The dream in one paragraph
The seed was: "I would like to add bluffing to the game. Can you propose a rational, facts based plan for letting computer opponents bluff?" When the dream started, the shipped app (v1.1.0) had no real bluffing. TAG, Rock and Calling station follow the value-only advice engine ("They never bluff"). The Maniac bets 60% of the time when checked to, "whatever it holds", which is random aggression rather than chosen bluffs. The dream turns this into rule-based bluffing that follows limit hold'em math. There are three bluff types: continuation bets, semi-bluffs, and river bluffs with Air or missed draws. A bot bluffs only against at most 2 live opponents (3 for the Maniac). A pure bluff also needs the estimated fold chance to be at least the break-even fold rate. Each style gets a fixed profile, and bots never adapt to the user. The advice range model keeps the balanced bluff share of 1 ÷ (P + 2) when an opponent bets, so hints stay right against bluffing bots. The Hand Review gains a bluff label when a bot's bluff is shown at showdown, plus a bluff-catching tip on river decisions where the user faced a bet. The result is 8 confirmed requirements (52 clauses), 3 epics, 2 milestones and 23 stories in Backlog.md (TASK-16, TASK-17, TASK-18; milestones m-5, m-6). None of them has been started yet.

## At a glance
| Item | Count |
|---|---|
| Goals | 6 (G-1..G-6) |
| Requirements | 8 (REQ-110..REQ-117), all Confirmed |
| By priority | Must 5 (REQ-110, 111, 113, 114, 115) · Should 3 (REQ-112, 116, 117) |
| Clauses | 52 active (51 at v1.0; REQ-116.8 added in v1.3) |
| Epics | 3 (TASK-16, TASK-17, TASK-18) |
| Milestones | 2: m-5 "Bluffing M1 Visible slice" (7 stories), m-6 "Bluffing M2 Complete" (16 stories) |
| Stories | 23 (16 in E01, 3 in E02, 4 in E03), all To Do |
| Acceptance criteria | 134 on stories (plus 9 outcome ACs on the 3 epic tasks) |
| Walking-skeleton stories | 3 (TASK-17.1, TASK-18.1, TASK-16.1) |
| Clause coverage | 52/52 (rtm.md) |
| Judge rounds | 2: round 1 FAIL (4 CRITICAL), round 2 PASS (0 CRITICAL/HIGH) |
| Requirement baseline versions | v1.0 → v1.1 → v1.2 → v1.3, all approved by the user on 2026-12-14 |
| User questions asked | 24 (Q-1..Q-24), each answered with the recommended option or the full recommended set |

## The journey

### 1. Interrogation
- **Seed:** the request quoted above. The app being extended is v1.1.0, which grew out of the earlier dreams limit-holdem-trainer and tlh-fixes-and-prefs.
- **Facts gathered from the code before asking anything:**
  - TAG, Rock and Calling station follow the value-only advice engine (docs/advice/postflop-rules.md lists "never bluff" under "Not applied yet").
  - maniac.json has a postflop check→bet deviation of 0.6 that ignores hand strength.
  - The advice range model assumes bets are for value.
  - Bots use a seeded RNG (REQ-028.1) and never read observed stats (REQ-029.2).
- **The math Claude laid out:**
  - Break-even fold rate: bet ÷ (pot + bet).
  - Balanced river bluff share: 1 ÷ (P + 2) of bets.
  - Semi-bluffs dominate in limit poker.
  - Bluff heads-up, as the preflop raiser, on dry or scare boards, in late position, and without showdown value. Never multiway or against calling stations.
- **What the user chose** (Q-1..Q-8):
  - All three bluff types (c-bets, semi-bluffs, river bluffs with missed draws). Check-raise bluffs were not chosen.
  - Bluffing is fixed per style, with no adaptation to the user, so REQ-029.2 stays.
  - The advice is updated to count bluffs.
  - Teaching happens through bluff labels at showdown and a bluff-catching tip in the review.
  - The Maniac's bluffs become hand-aware (Q-5).
  - The per-style plan was accepted (Q-6).
  - No Settings switch (Q-7).
  - Bluffing applies everywhere (Q-8).
- **Waiting room:** a bluff stats page, and advice that suggests the user bluff (Q-4).
- **Divergent methods:**
  - *Pre-mortem:* over-bluffing that teaches calling-station habits (R-1); advice left value-only (led to Q-3); bluffs never visible (R-3 and the tip); style identities blurring (G-4).
  - *Stakeholder round table:* learner (G-6), poker coach (balanced ratio, semi-bluffs; G-1), maintainer (determinism, import boundary, stable bands).
- **G1:** the user approved the vision on 2026-12-14 (6 goals, 4 assumptions, 5 risks).

### 2. Solidification
- **Facts given before Q-9..Q-12:** the range model already keeps Draw on a bet but drops Air; on the river, busted draws still count as Draw; ranges are unweighted, so bluffs are modelled by keeping a set number of Air combos.
- **Answers:**
  - Q-9: style targets accepted (TAG river 8–20%, c-bet 60–80%; Maniac river 25–50%, c-bet 80–95%, ≤3 opponents; Rock no river bluffs; Station none; REQ-027 unchanged).
  - Q-10: the advice assumes the balanced share, Air at 1/(P+2), style-independent.
  - Q-11: the tip appears on river decisions only.
  - Q-12: old replay codes may replay differently.
- **Self-review fixes:** a = ⌊k ÷ (P+1)⌋; fold-chance check only for pure bluffs; missed flush-and-straight text; tip says "bet|raise"; REQ-116 lowered to Should.
- **Area reviews Q-13..Q-16:** all confirmed. lint-req --final clean apart from one accepted WARN (Must share 62%).
- **Gates:** 12 Clear, 3 N/A (user classes, entities, operations). No TBDs.
- **G2:** baseline v1.0 approved on 2026-12-14 (REQ-110..REQ-117, 51 clauses).
- **Changes after G2** (all recommended options):
  - **v1.1** (Q-17..Q-20): "<rank> high" uses the bot's higher hole card; label under "Shown at showdown"; raise amount = chips the raiser put in; w includes the bet; fractional P unrounded; "1 in n" halves up; tie order high card → second card → suit.
  - **v1.2** (Q-21): c-bet denominator = raiser's chance to bet first; scare and acting-last factors multiply, capped at 1; REQ-114.3 counts calls of a bet or raise, result = net chips from the call to hand end, in big bets.
  - **v1.3** (Q-22..Q-24): tip in the review's unit (new REQ-116.8); acting last = no one left to act after the bot; vision G-4 aligned.

### 3. Weaving
- **Map:** E01 "Play against bots that bluff" (26 clauses, wave 2); E02 "Get hints and grades that account for bluffs" (11, wave 1); E03 "Review the hand" (15 after REQ-116.8, wave 1).

| | E01 Bots (wave 2) | E02 Hints/grades (wave 1) | E03 Review (wave 1) |
|---|---|---|---|
| M1 Visible slice (m-5) | TASK-16.1, 16.2, 16.3, 16.4 | TASK-17.1, 17.2 | TASK-18.1 |
| M2 Complete (m-6) | TASK-16.5 … 16.16 (12 stories) | TASK-17.3 | TASK-18.2, 18.3, 18.4 |

- **Walking skeleton (M1):** TASK-17.1 (bet narrowing, golden spots re-pinned) → TASK-16.1 (TAG river bluff with harness record) → TASK-18.1 (bluff label, the "magic moment").
- **Decisions:** REQ-114.3 moved into E01 (measurable only once bots bluff); M1 covers the TAG only; reporting (TASK-16.6) precedes the band stories; Should items in M2; labels and tip split into smaller stories.
- **Apply:** 28 Backlog items created (2 milestones, 3 epics, 23 stories).

### 4. Judgment
- **Round 1 — FAIL.** Mechanical: 0 errors, 51/51. Findings: 4 CRITICAL, 13 MEDIUM, 7 LOW.
  - CRITICAL: c-bet denominator (REQ-111.1, 111.3); river calls of a bet only, not bet or raise (REQ-114.3); acting last tested only on the river (REQ-110.7).
  - Back to the user: Q-22..Q-24 → baseline v1.3.
  - Fixed before round 2: all CRITICALs, dependencies, fold-share derivation, harness record fields, v1.1.0 baseline runtime method (temporary worktree), suit order c<d<h<s, concrete river example, hint-change AC, chips AC, full tip strings.
- **Round 2 — PASS.** Mechanical: 0 errors, 1 warning (TASK-17.1 has 9 ACs), 52/52. Findings: 0 CRITICAL, 0 HIGH, 4 MEDIUM, 7 LOW.
  - After the PASS, Claude added the two GLOBAL hidden dependencies: TASK-16.15 on TASK-16.7; TASK-16.13 on TASK-16.7 and TASK-16.9.
- **Accepted residual gaps:**
  - M1 records TAG band figures but enforces them only in TASK-16.7 (M2).
  - TASK-17.1 has 9 ACs and was not split.
  - Rock and Maniac data ACs don't test rejection of a factor below 1.
  - TASK-16.15 has no rework owner if the river-call mean is below 0.
  - Missed-draw examples in TASK-18.1/18.2 lack concrete boards.
  - No `--lineup` flag named for the all-TAG run; TASK-16.8 is large; TASK-17.3 says "reference machine" without naming it.

## Backlog structure
All tasks are labelled `dream-bot-bluffing` and are To Do.

### m-5 — Bluffing M1 Visible slice (0/7 done)
| Ord | Task | Story | Priority | ACs | Deps |
|---|---|---|---|---|---|
| 1000 | TASK-17.1 [skeleton] | Flop and turn bet ranges keep the balanced bluff share | High | 9 | — |
| 2000 | TASK-18.1 [skeleton] | Bluff label for a bot's missed draw bet on the river and shown at showdown | High | 7 | — |
| 3000 | TASK-17.2 | River bet ranges keep the balanced share of Air and missed draws | High | 8 | 17.1 |
| 4000 | TASK-16.1 [skeleton] | TAG bluffs the river with Air or a missed draw when a fold is likely enough | High | 8 | 17.2 |
| 5000 | TASK-16.2 | Playtest records whether each bot bet or raise was value or a bluff rule | High | 5 | 16.1 |
| 6000 | TASK-16.3 | TAG makes continuation-bet bluffs on the flop with Air | High | 8 | 16.1, 17.1 |
| 7000 | TASK-16.4 | TAG semi-bluffs draws on the flop and turn | High | 8 | 16.1 |

### m-6 — Bluffing M2 Complete (0/16 done)
| Ord | Task | Story | Priority | ACs | Deps |
|---|---|---|---|---|---|
| 8000 | TASK-16.5 | Scare cards and acting last raise bluff probabilities | High | 8 | 16.1, 16.3, 16.4 |
| 9000 | TASK-16.6 | Playtest CLI reports bluff figures per style | High | 6 | 16.2 |
| 10000 | TASK-16.7 | TAG meets its bluff profile and keeps its bands and strength | High | 5 | 16.3, 16.5, 16.6 |
| 11000 | TASK-16.8 | The Maniac bluffs with up to 3 opponents instead of betting any hand | High | 6 | 16.3, 16.5, 16.6 |
| 12000 | TASK-16.9 | The Rock semi-bluffs only by betting | High | 7 | 16.5, 16.6 |
| 13000 | TASK-16.10 | Playtest audit checks every recorded bluff against the bluff rules | High | 5 | 16.2, 16.8 |
| 14000 | TASK-16.11 | Replays reproduce every bot bluff | High | 3 | 16.3, 16.4 |
| 15000 | TASK-16.12 | TAG pure bluffs pay for themselves | Medium | 3 | 16.7 |
| 16000 | TASK-16.13 | Bot decisions and playtests stay fast with bluff rules | Medium | 3 | 16.7, 16.8, 16.9 |
| 17000 | TASK-17.3 | Hints stay within 1 second with bluff-aware ranges | Medium | 2 | 17.2 |
| 18000 | TASK-18.2 | Bluff labels for Air bluffs and flop/turn semi-bluffs, naming the latest street | High | 8 | 18.1 |
| 19000 | TASK-18.3 | Bluff-catching tip on a river call against a single bet | Medium | 8 | — |
| 20000 | TASK-16.14 | The Calling station never bluffs | High | 4 | 16.3, 16.4, 16.6 |
| 21000 | TASK-16.15 | Advice-following river calls against bot bets break even | High | 5 | 16.7, 16.8, 16.9, 16.14 |
| 22000 | TASK-16.16 | Bots bluff in every game type and table size | High | 3 | 16.3, 16.4 |
| 23000 | TASK-18.4 | Bluff-catching tip on river folds and raises, naming the last river bettor | Medium | 5 | 18.3 |

Epic tasks: TASK-16 (5 outcome ACs), TASK-17 (2), TASK-18 (2).

## Traceability summary
The full clause-to-AC matrix is in [rtm.md](rtm.md). All 52 clauses are covered.

| Requirement | Stories |
|---|---|
| REQ-110 Bluff rules (Must) | TASK-16.1, 16.2, 16.3, 16.4, 16.5, 16.8, 16.9, 16.10, 16.11, 16.14, 16.16; DoD |
| REQ-111 Style bluff profiles (Must) | TASK-16.6, 16.7, 16.8, 16.9, 16.14; DoD |
| REQ-112 Bluffs are profitable (Should) | TASK-16.6, 16.12 |
| REQ-113 Range model includes bluffs (Must) | TASK-17.1, 17.2 |
| REQ-114 Advice regression and calling results (Must) | TASK-17.1, 17.2; TASK-16.15; DoD |
| REQ-115 Bluff label at showdown (Must) | TASK-18.1, 18.2; DoD |
| REQ-116 Bluff-catching tip (Should) | TASK-18.3, 18.4 |
| REQ-117 Speed kept (Should) | TASK-16.13, 17.3; DoD |

Thinner coverage: REQ-110.9 and REQ-115.1 each rest on one AC; REQ-110.7's factor-at-least-1 rule is enforced by an AC only for the TAG.

## Where to start
**Ready now:** TASK-17.1, TASK-18.1, TASK-18.3.

Build order:
1. **TASK-17.1:** flop/turn bet ranges keep the balanced Air share; re-pins golden spots. The largest M1 story.
2. **TASK-18.1:** the river missed-draw bluff label.
3. **TASK-17.2:** river bet ranges.
4. **TASK-16.1:** the TAG's first bluff (river) with the fold-chance condition.
5. **TASK-16.2:** the harness record of value vs bluff rule.

## Deferred, out of scope and waiting room
- **Out of scope:** check-raise bluffs (Q-1); bots adapting to the user (Q-2); advice reading bot styles (Q-3); a Settings switch (Q-7); exact replay of v1.1.0 codes (Q-12).
- **Waiting room:** bluff statistics on the Statistics screen; advice that recommends the user bluff (Q-4).

## Assumptions, risks and open concerns
- **Assumptions:** A-1 bands hold after retuning; A-2 typical-player fold shares are good enough; A-3 few golden spots move; A-4 the speed budgets hold.
- **Risks:** R-1 over-bluffing (G-1); R-2 advice over-corrects (REQ-114.3); R-3 bluffs invisible (REQ-116); R-4 bands break (REQ-111.6); R-5 hidden cards revealed (REQ-115.5).
- **Open concerns carried into the build:** M1 doesn't enforce the TAG bands until TASK-16.7; TASK-16.15 has no rework path if the river-call mean is below 0; TASK-17.1 is large; open LOWs listed above.
- **Artifact drift:** story-map.md and map.json still say "baseline v1.0" and "51 clauses", and the story map places the label in the "result section". The requirements (v1.3) and the Backlog stories are authoritative.

## Artifact index
| Artifact | Path / ID |
|---|---|
| Journal | dreams/bot-bluffing/journal.md |
| Q&A log | dreams/bot-bluffing/qa-log.md |
| Coverage gates | dreams/bot-bluffing/gates.md |
| Vision | dreams/bot-bluffing/vision.md — doc-303 |
| Requirements v1.3 | dreams/bot-bluffing/requirements.md — doc-304 |
| Story map | dreams/bot-bluffing/story-map.md — doc-305 |
| Traceability matrix | dreams/bot-bluffing/rtm.md |
| Judgments | judgment-1.md, judgment-2.md; judgments/round-1, judgments/round-2 |
| Plan | plan/map.json, weave-plan.json, check-plan.json, id-map.json, epics/{E01,E02,E03}.json |
| Backlog | Epics TASK-16, TASK-17, TASK-18; milestones m-5, m-6 |
