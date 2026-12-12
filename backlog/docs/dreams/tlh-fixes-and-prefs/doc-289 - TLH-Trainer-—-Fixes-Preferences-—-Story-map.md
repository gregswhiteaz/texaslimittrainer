---
id: doc-289
title: TLH Trainer — Fixes & Preferences — Story map
type: specification
created_date: '2026-12-12T17:45:00Z'
updated_date: '2026-12-12T17:45:00Z'
tags:
  - dream-tlh-fixes-and-prefs
---
# Story map: TLH Trainer — Fixes & Preferences

Baseline: requirements v1.0 (REQ-101..REQ-105, 40 clauses) · Plan: `plan/map.json`
Builds on TLH Trainer v1.0.0 (dream `limit-holdem-trainer`, all tasks Done). Milestone titles are prefixed
"Fixes & Prefs" so they do not clash with the completed M1/M2/M3 milestones in Backlog.

## Backbone (journey order)

| | E01 Choose a card back (REQ-101, REQ-102) | E02 Fold preflop and get feedback (REQ-103, REQ-104, REQ-105) |
|---|---|---|
| **M1 Fixes & Prefs M1 Visible slice** | **[skeleton]** Every face-down card draws the Blue cross-hatch back (white border, diamond lattice) by default (REQ-102.1–.3, .5, .6, REQ-101.5) | **[skeleton]** Correct lone preflop fold shows the check panel for 1.0 s, no extra wait before auto-deal (REQ-103.1–.4, .13) · Wrong lone preflop fold opens the Hand Review and waits for Deal next hand, auto-open on or off; stats unchanged (REQ-104) |
| **M2 Fixes & Prefs M2 Complete** | Settings card-back swatch picker: Logo/Blue/Green/Red radio group, saves at once, survives reload, keyboard + 44 px targets, mid-session change (REQ-101.1–.4, .7–.10) · Stored settings without the field load as Blue (REQ-101.6) · Green/Red backs + Logo unchanged + border contrast ≥ 3:1 on felt (REQ-102.4, .7, .8) | Check panel accessibility: no focus/click blocking, "Correct fold" polite announcement, reduce-motion (REQ-103.5–.7) · Edge rules: cash/SnG × Rapid/Realistic, after hint, forced Leave-table fold, non-lone hands, paused by Settings overlay (REQ-103.8–.12) · Opt-in 200-hand Rapid throughput check still passes (REQ-105.1) |

## Walking-skeleton path (M1)
Open the table → face-down cards show the Blue cross-hatch back → fold 7-2 offsuit preflop → green check panel
flashes for 1.0 s → next hand auto-deals at 1.5 s → fold pocket aces preflop → Hand Review opens with a Major
error entry and waits for Deal next hand.

## Waves
- **Wave 1: E01, E02.** The two activities share no code paths (card rendering/settings vs. fold grading/feedback),
  so both epics are written in parallel and no cross-epic dependencies are expected.

## Ordering rationale
- M1 gives the user both visible fixes from the vision's "magic moment" at once; the default Blue back needs no
  picker, so the setting UI moves to M2.
- In E02 the wrong-fold review (REQ-104) is in M1 because it is the costliest miss ("fold pocket aces"); the
  check panel's timing is the riskiest item (A-1: grade available synchronously for the 100 ms target), so it is
  built first.
- REQ-105 (Should) is a dedicated opt-in slow-test story in M2, after the check panel exists.
- Cross-cutting DoD (Playwright in Chromium + WebKit, axe, no new network requests, slow checks opt-in) lives in
  `dod_global`.
