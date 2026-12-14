# Dream judgment — round 2

**Verdict: PASS**

Rule: PASS = mechanical check has 0 errors AND judges report 0 CRITICAL/HIGH findings AND every epic was judged.

- Mechanical errors: 0 (warnings: 1)
- Clauses covered (mechanical): 52/52
- Judge findings: CRITICAL 0, HIGH 0, MEDIUM 4, LOW 7

## MEDIUM
| ID | Scope | Owner | Location | Finding | Fix |
|---|---|---|---|---|---|
| J-E01-M1-band-gap-MEDIUM | E01 | weaver | E01-S01, E01-S03, E01-S04 (m-5) vs E01-S07 (m-6) | M1 puts TAG bluffing into the product (S01, S03, S04). The ACs that require the REQ-027/REQ-111 bands to hold (S07#AC1, AC4) are in M2. The M1 stories' DoD#5 only 'records' --check-styles figures, so M1 could ship with TAG outside its bands (Must, REQ-111.6) and no story failing. | Either add an AC to S01 or S03 that the Mixed 6-max --check-styles REQ-027 bands still hold (the M1 gate), or state in the M1 milestone description that band tuning follows in M2 and M1 is not released on its own. |
| J-GLOBAL-TASK-16.13-hidden-dependency | GLOBAL | weaver | TASK-16.13#AC1-AC2 | AC1 times every style and AC2 times the full Mixed 100,000-hand playtest, but TASK-16.13 depends only on TASK-16.8; the Rock (16.9) and TAG tuning (16.7) are not ancestors, so the timing can be run and passed before all bluff rules exist. | Add dependencies TASK-16.9 and TASK-16.7 (or TASK-16.15) to TASK-16.13. |
| J-GLOBAL-TASK-16.15-hidden-dependency | GLOBAL | weaver | TASK-16.15#AC1 | AC1 measures river-call results against the final Mixed bots, but TASK-16.15 does not depend on TASK-16.7 (TAG profile tuning); retuning TAG bluff probabilities after 16.15 passes changes the figure it checked. | Add dependency TASK-16.7 to TASK-16.15. |
| J-GLOBAL-TASK-17.1-too-big | GLOBAL | weaver | TASK-17.1 (mechanical C5-MANYAC) | 9 ACs mixing range narrowing, tie-break order, observed basis, hint change and golden-spot/grading re-pin; it is the M1 foundation, so its size is a schedule risk. | Split golden-spot and grading regression (AC8, AC9) into their own story, or accept with a note; not blocking. |

## LOW
| ID | Scope | Owner | Location | Finding | Fix |
|---|---|---|---|---|---|
| J-E01-E01-S08-S09-factor-floor-LOW | E01 | weaver | E01-S08#AC5, E01-S09#AC3 | REQ-110.7 says each factor is at least 1. Only E01-S05#AC8 (TAG) rejects a factor below 1. The Rock and Maniac data ACs check justifications only, so a factor of 0.5 in rock.json or maniac.json would pass. | Add to both ACs: 'and a copy with a factor below 1 is rejected' [REQ-110.7]. A shared style-file validator test would also do. |
| J-E01-E01-S07-AC1-lineup-LOW | E01 | weaver | E01-S07#AC1 | The command is `npm run playtest -- --hands 100000 --size 6 --check-styles` with '(all TAG)' only in prose. It has no --lineup value, so the all-TAG run is not explicit. E01-S12 and E01-S14 depend on the same command. | Name the lineup flag that gives all-TAG, e.g. `--lineup tag`, in S07#AC1 and S14#AC1. |
| J-E01-E01-S09-size-LOW | E01 | weaver | E01-S09 | One story removes a deviation, authors three probabilities and two factor sets, and tunes two bands plus the REQ-027 bands. It is the largest tuning story and carries 6 ACs, each needing a 100,000-hand run. | Optional: split the deviation removal and data authoring from the band-tuning acceptance. Not blocking. |
| J-E02-E02-S01-too-many-acs | E02 | weaver | E02-S01 (TASK-17.1) | Mechanical warning C5-MANYAC: 9 ACs. AC8 and AC9 are regression checks of the same capability, so splitting is optional. | Optional: leave as is, or move AC8/AC9 regression to a DoD item. |
| J-E02-E02-S03#AC1-reference-machine | E02 | weaver | E02-S03#AC1 (TASK-17.3) | AC1 says 'on the reference machine' without naming it or pointing to the existing perf harness setting; the note names the test file but the machine is undefined. | Say 'under ADVICE_PERF_SCALE=1 in tests/advice/postflop.perf.test.ts, as original REQ-055.1 is measured'. |
| J-E03-E03-S01#AC1-board-unspecified | E03 | weaver | E03-S01#AC1-2, E03-S02#AC4-5 | Missed-draw and semi-bluff ACs describe boards only as 'exactly two hearts and no completed straight' or 'a four-flush'; with Q9 hole cards a board pairing the queen or nine would be Pair, not Draw, so the example is not fully determined. | Give a concrete board, e.g. Kh 7h 2c 4s Jd for Qh9h, in AC1 and similar exact boards for the straight and combined draw cases. |
| J-GLOBAL-TASK-16.15-no-remedy-story | GLOBAL | weaver | TASK-16.15 notes | If the mean river-call result is below 0 the fix is said to belong in advice or bluff tuning, but no story or AC owns that rework (G-5 depends on it). | State in 16.15 that a failing figure reopens TASK-17.1/17.2 or 16.7 tuning before 16.15 is done. |
