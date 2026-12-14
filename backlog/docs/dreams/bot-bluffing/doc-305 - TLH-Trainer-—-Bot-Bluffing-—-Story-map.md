---
id: doc-305
title: TLH Trainer — Bot Bluffing — Story map
type: specification
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-14T16:30:00Z'
tags:
  - dream-bot-bluffing
---
# Story map: TLH Trainer — Bot Bluffing

Baseline: requirements v1.0 (REQ-110..REQ-117, 51 clauses) · Vision: vision.md · Plan: plan/map.json

## Backbone (journey order)

| | E01 Play against bots that bluff | E02 Get hints and grades that account for bluffs | E03 Review the hand |
|---|---|---|---|
| **Wave** | 2 | 1 | 1 |
| **Clauses** | REQ-110.*, REQ-111.*, REQ-112.*, REQ-114.3, REQ-117.1, REQ-117.3, REQ-117.4 | REQ-113.*, REQ-114.1, REQ-114.2, REQ-117.2 | REQ-115.*, REQ-116.* |
| **M1 Visible slice** | **[skeleton]** TAG river bluff with Air/missed draw: no one bet the river, ≤ 2 live opponents, fold chance ≥ break-even, authored + justified probability, seeded draw, harness record of value vs bluff rule (110.1 river, .3, .4, .5, .6, .8, .9, .11) · TAG continuation-bet bluff (110.1 c-bet) · TAG semi-bluff bet/raise of a single bet on flop/turn (110.1 semi) · No check-raise bluff on a street the bot checked (110.2) | **[skeleton]** Flop/turn bet keeps Strong/Pair/Draw + ⌊k ÷ (P + 1)⌋ Air, lowest showdown value first, too-few-Air case, both bases, no style read; golden spots re-pinned with reasons, grading unchanged (113.1, .3, .4, .5, .6, 114.1, 114.2) · River bet keeps Strong/Pair + balanced share of Air and Draw (113.2) · Bots and hints share the same narrowing (113.7) | **[skeleton]** Bluff label for a missed draw bet on the river and shown at showdown: "Ben bluffed the river with a missed flush draw.", from shown cards/board/public actions only, result section, seat order, screen-readable (115.1, .3 river-draw, .5, .6) |
| **M2 Complete** | Scare-card and acting-last factors (110.7) · Playtest CLI bluff report per style: counts per type, river bluff share, HU c-bet rate, pure-bluff win-without-showdown share, mean break-even fold rate (111.8) · TAG profile bands + `--check-styles` failure (111.1, 111.6, 111.7) · Rock: semi-bluff bets only (111.2) · Maniac: drop "check, bet instead", bluffs with ≤ 3 opponents, bands (111.4, 111.3) · Calling station never bluffs (111.5) · Bluff audit over Mixed 100k (110.1–.5 fit criterion) · Replay reproduces every bluff; old replay codes deal same cards (110.8, 110.12) · Cash + SnG, heads-up to full ring (110.10) · Bluff profitability report (112.1, 112.2) · Advice-following seat river-call check with 95% CI (114.3) · Bot decision p95 ≤ 100 ms and playtest runtime ≤ 1.20× v1.1.0 (117.1, 117.3, 117.4) | range-model.md worked example; postflop-rules.md "never bluff" note amended (113.8) · Hint card p95 ≤ 1.0 s with new narrowing (117.2) | Air labels "<Name> bluffed the <street> with <rank> high" and flop/turn semi-bluff labels; latest street wins; Strong/Pair-only bettors get none (115.2, .3, .4, .7) · No label for folded/mucked/user hands (115.5) · Bluff-catching tip on river call/fold/raise facing a bet, exact text and formulas, last river bettor, separate line after explanation (116.1–.4, .6, .7) · No tip on flop/turn or river decisions owing nothing (116.5) |

## Walking-skeleton path (M1)

1. **E02 range model (bet narrowing keeps balanced bluff share)** — the shared foundation: the bot fold-chance check (REQ-110.4) reads opponents' ranges through this narrowing (REQ-113.7), and hints change with it. Golden spots are re-pinned here because the DoD requires 100% golden-spot pass on every story.
2. **E01 TAG river bluff** — the first chosen bluff a user can meet at the table, with the harness record that later reporting builds on.
3. **E03 bluff label** — the user sees the bluff named in the Hand Review after showdown (the vision's "magic moment"; the label does not depend on E01 code, it only needs shown cards and public actions, so scripted hands test it).

Then, still in M1: TAG c-bet and semi-bluff, the no-check-raise rule, and river narrowing.

## Waves

- **Wave 1: E02, E03** (written in parallel). E02 owns the range-model change that both bots and hints use. E03 depends only on existing hand classes and public hand data.
- **Wave 2: E01.** Its fold-chance rule and the advice-following river-call check (REQ-114.3) need E02's narrowing, so its stories may depend on E02 stories.

## Ordering rationale

- REQ-113 is shared by bots (fold chance, REQ-110.4/REQ-113.7) and hints, so it comes first (wave 1, M1 skeleton). It is risky because it moves golden spots (A-3).
- REQ-114.3 (the advice-following seat's river calls against bot bets) is in the Hints area but can only be measured once bots bluff, so it is assigned to E01 (wave 2). Putting it in E02 would make a wave-1 story depend on a wave-2 one.
- Style tuning (REQ-111) needs the bluff rules (REQ-110) and the playtest reporting (REQ-111.8, built on the REQ-110.11 harness record), so the reporting story comes before the per-style band stories in M2.
- M1 contains only the TAG: it already uses all three bluff types and is the style the user meets most; Rock, Maniac and Calling station profiles, plus the scare-card/position factors, are M2 tuning work. Every behaviour-changing M1 story still runs the Mixed `--check-styles` playtest (DoD), so the TAG bands are watched from the start.
- Should items (REQ-112 profitability, REQ-116 bluff-catching tip, REQ-117 speed) sit in M2; speed checks run in the opt-in slow group only (REQ-117.4).
