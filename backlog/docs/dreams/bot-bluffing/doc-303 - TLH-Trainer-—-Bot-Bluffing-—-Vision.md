---
id: doc-303
title: TLH Trainer — Bot Bluffing — Vision
type: specification
created_date: '2026-12-14T16:10:00Z'
updated_date: '2026-12-14T16:36:00Z'
tags:
  - dream-bot-bluffing
---
# Vision: TLH Trainer — Bot Bluffing

Status: APPROVED by user on 2026-12-14
Dream slug: bot-bluffing
Builds on: dreams/limit-holdem-trainer (baseline v1.9) and dreams/tlh-fixes-and-prefs (v1.0); app v1.1.0, live on GitHub Pages

## 1. Problem and purpose
- The problem, in the user's words: "I would like to add bluffing to the game. Can you propose a rational, facts based plan for letting computer opponents bluff?"
- Why it matters: real Limit Hold'em opponents bluff, and reading and catching bluffs is a core skill. Today the trainer can't teach it. TAG, Rock and Calling station follow the advice engine, which bets only for value: the code docs say "They never bluff". The Maniac bets 60% of the time when checked to, "whatever it holds", which is random aggression rather than chosen bluffs. So a bot's bet almost always means strength, and the user learns to over-fold.
- What happens today: the user can fold to any TAG or Rock bet without much risk. The advice's opponent ranges assume bets are for value, which is accurate only because bots don't bluff.

## 2. Goals (measurable outcomes)
Measured in seeded playtests (the existing `src/playtest` tooling); exact numbers are set in Solidify.
- G-1: Bluffs follow limit hold'em math. TAG's river bluff share is close to the balanced rate of 1 ÷ (P + 2) of its river bets, where P is the pot in bets before the bet. Measured by its bluff share in a seeded all-TAG playtest landing in a target band (about 8–20%).
- G-2: Bluffs are chosen, not random. Every bot bluff happens with at most two opponents in the hand, and with a hand the value rules would have checked or folded. Each one is one of the three chosen types. Measured by a playtest audit in which 100% of bot bluffs meet these conditions.
- G-3: Bluffs are rational. Across a playtest, the share of TAG bluffs that win without a showdown is at least the average break-even fold rate for those bets. Measured as the win-without-showdown share ≥ the mean of bet ÷ (pot + bet).
- G-4: Styles keep their identity. Every style's VPIP, PFR and aggression stay inside its current REQ-027 bands. The Rock makes only semi-bluffs with flush draws and open-ended straight draws, and the Calling station makes no bluffs. Measured by the existing style-band playtest checks.
- G-5: The advice stays right. Hints and grades account for bluffs, so following the advice against bluffing bots does no worse at calling down than it did before. Measured by a playtest where an advice-following seat's river calls against bot bets break even or better.
- G-6: The user learns from bluffs. When a bot's bluff is shown at showdown, the review says so; when the user faced a bet, the review explains the bluff-catching odds. Measured by these appearing in 100% of the matching scripted hands.

## 3. Stakeholders and user classes
| User class | Description | Goals | Skill level | Frequency of use | Priority |
|---|---|---|---|---|---|
| The player (owner) | Single user training Limit Hold'em on Mac (Dock app and Pages) and iPad | Learn to spot and catch bluffs; face realistic opponents | Intermediate player, non-developer | Regular sessions | Primary |

## 4. Core experience
- The "magic moment": you call a TAG's river bet with just ace-high, the cards turn over, and the review says "Ben bluffed with a missed flush draw. He needed you to fold 1 time in 7; your call needed him bluffing 1 time in 8." You caught it, and you know why it was right.
- Top user activities in journey order (story-map backbone):
  1. Play against bots that bluff by style (continuation bets, semi-bluffs, river bluffs)
  2. Get hints and grades that account for bluffs
  3. Review the hand: bluffs labelled at showdown, plus a bluff-catching tip when you faced a bet

## 5. Scope
- In scope (this release):
  - Three bluff types, decided by rules: (a) continuation bets by the preflop raiser; (b) semi-bluffs, betting or raising with a flush draw or straight draw; (c) river bluffs with missed draws or hands that can't win a showdown.
  - Conditions for every bluff: at most two opponents; a hand the value rules would check or fold; the estimated fold chance above break-even. Dry boards, scare cards and late position make a bluff more likely. Frequency is capped by the balanced ratio and scaled by style.
  - Styles:
    - **Rock:** semi-bluffs with flush draws and open-ended straight draws only, no pure bluffs.
    - **TAG:** all three types, near the balanced rate.
    - **Maniac:** keeps its high betting rate, but its bluffs become hand-aware (draws, air, scare cards), retuned to stay in its current bands.
    - **Calling station:** never bluffs.
  - Fixed per style. Bots never adapt to the user (REQ-029.2 stays).
  - Advice: the opponent range model counts bluffs, so the chance a bet is a bluff is part of the equity.
  - Review: a bluff label at showdown, and a bluff-catching tip on user decisions that faced a bet.
  - Everywhere: cash and Sit & Go, heads-up to full ring. Always on, with no Settings switch.
- Later releases: none named.
- Explicitly NOT in scope: check-raise bluffs (Q-1); bots adapting to the user's habits (Q-2); per-style reads in the advice (Q-3); a Settings switch (Q-7).
- Waiting room: bluff stats on the stats page; advice that suggests the user bluff (Q-4).

## 6. Platform and form
- The existing app: single-user offline React/Vite PWA in TypeScript, with desktop and tablet layouts, Dock install and GitHub Pages. No accounts and no network.

## 7. Constraints
- Bots stay deterministic from their seeded generator (REQ-028.1).
- The advice still never reads a bot's style or settings: the import boundary stays (docs/advice/range-model.md).
- Bot decisions stay within today's speed budget, so playtests and Rapid play don't slow down. The 200-hands-per-hour Rapid check keeps passing.
- Slow playtest checks stay in the opt-in slow group, not in every CI push.
- This amends the original requirements' bot-style rules and the "Not applied yet: never bluff" advice rule.

## 8. Glossary seeds
| Term | Meaning |
|---|---|
| Bluff | A bot bet or raise made where the value rules would check or fold |
| Semi-bluff | A bluff with a draw: a flush draw or open-ended straight draw (the range model's Draw class) |
| Continuation bet | A flop bet by the player who made the last preflop raise |
| Break-even fold rate | bet ÷ (pot + bet): how often a bluff must win right away to break even |
| Balanced bluff share | 1 ÷ (P + 2) of a bettor's river bets, which leaves the caller indifferent |
| Showdown value | A hand's chance to win if the hand is checked down |
| Bluff-catching tip | The review note on the bluff share a call needs to break even |

## 9. Assumptions (falsifiable)
| ID | Assumption | Impact if wrong | Owner |
|---|---|---|---|
| A-1 | Bluffs can be added as a layer on top of each style's value decision without breaking its existing calibration | Style bands need re-tuning | Claude (verify in playtests) |
| A-2 | The fold chance can be estimated from the action-based ranges the bots already use, with no new data | Bluff selection is cruder than planned | Claude |
| A-3 | Adding bluffs to the advice range model keeps hint equity accurate within today's equity budget | Hints slow down or drift | Claude (measure) |
| A-4 | Old replay codes may play out differently once bots bluff. Saved hand records are unchanged, and that is acceptable | The user expects old codes to replay exactly | User (confirm in Solidify) |

## 10. Risks and open questions
| ID | Risk / question | Mitigation / next step |
|---|---|---|
| R-1 | Bots bluff so much that calling everything becomes right, which teaches the wrong lesson | Cap at the balanced rate per style; goal G-1 |
| R-2 | The advice over-corrects and calls down too much against value bettors | Goal G-5 playtest; the "typical player" bluff share stays modest |
| R-3 | Bluffs are invisible because the user folds and the cards stay hidden | Labels only at showdown, by design; a bluff-catching tip still appears when the user folds |
| R-4 | Re-tuning breaks the Maniac's or the TAG's existing band checks | Run style-band playtests in every relevant story |
| R-5 | The review reveals hidden cards | A label appears only when the cards were shown at showdown |

## 11. Needs vs. proposed solutions
| The user proposed… | The underlying need is… |
|---|---|
| "Let computer opponents bluff" | Practise reading and catching bluffs against realistic opponents |
| "Rational, facts based plan" | Bluff frequency and hand choice follow limit hold'em math, not randomness |

## Divergent explorations performed
- Pre-mortem ("it's six months later and bluffing made the trainer worse, why?"):
  - bots over-bluff and teach calling stations (R-1)
  - the advice was left value-only and told the user to fold to bluffs (led to Q-3)
  - bluffs were never visible (R-3, and the bluff-catching tip)
  - style identities blurred (G-4)
- Stakeholder round table:
  - **Learner:** wants to see bluffs and know when to call (G-6).
  - **Poker coach:** insists on the balanced ratio and on semi-bluff dominance in limit (G-1, the three types).
  - **Maintainer:** wants determinism, the advice import boundary and stable playtest bands (section 7).
