# Dream judgment — round 1

**Verdict: FAIL**

Rule: PASS = mechanical check has 0 errors AND judges report 0 CRITICAL/HIGH findings AND every epic was judged.

- Mechanical errors: 0 (warnings: 0)
- Clauses covered (mechanical): 40/40
- Judge findings: CRITICAL 1, HIGH 2, MEDIUM 7, LOW 5

## CRITICAL
| ID | Scope | Owner | Location | Finding | Fix |
|---|---|---|---|---|---|
| J-GLOBAL-REQ-102.5-partial-must | GLOBAL | weaver | TASK-14.2 (E01-S02) AC3/AC5/AC7 | REQ-102.5 says every face-down card in the app uses the CHOSEN back. The all-screens sweep exists only in TASK-14.1#AC4 (Blue/default). TASK-14.2 ACs check only 'table face-down cards', so non-table or half-size seat-marker/showdown cards could stay Blue and no AC fails. | Add AC to TASK-14.2: Given Red (then Green, then Logo) is chosen, When every screen that can show a face-down card is visited (seats, seat marker, showdown, any other), Then every face-down card uses that back and none uses another [REQ-102.5]. |

## HIGH
| ID | Scope | Owner | Location | Finding | Fix |
|---|---|---|---|---|---|
| J-E01-E01-S02-hidden-dependency | E01 | weaver | E01-S02 / E01-S04 | E01-S02 adds the cardBack field to the settings record, but REQ-101.5/.6 (default Blue, old records load) live only in E01-S04, ordered after it (ordinal 5000). S04's own note says parseSettings rejects records with missing fields today, and green main pushes redeploy to Pages, so shipping S02 alone makes existing users' stored settings fail to load. S02 AC3 also assumes Blue is already selected. | Move the default and old-record migration (AC1-AC3 of E01-S04) into E01-S02, or order E01-S04 (field, default, tolerant parse) before E01-S02 and make S02 depend on it. |
| J-GLOBAL-TASK-14.2-hidden-dependency | GLOBAL | weaver | TASK-14.2 / TASK-14.3 (E01-S02 / E01-S04) | TASK-14.2 adds the cardBack field to the settings record; its own notes for TASK-14.3 say parseSettings today rejects records with a missing field. TASK-14.3 (ordinal 5000) depends on 14.2 and is ordered after it, yet Pages redeploys on every green main push, so 14.2 alone could wipe or reset an existing user's stored settings. | Fold the old-record load (REQ-101.6 AC) into TASK-14.2, or make 14.2 depend on 14.3's migration (invert the dependency and order). Add to 14.2: Given a pre-change stored record, When the app loads, Then other settings keep their values. |

## MEDIUM
| ID | Scope | Owner | Location | Finding | Fix |
|---|---|---|---|---|---|
| J-E01-E01-S02#AC-REQ-102.5-sweep | E01 | weaver | E01-S02#AC3-AC5 | REQ-102.5 (no screen keeps the old back) is checked only for Blue (E01-S01#AC4). S02 checks 'table face-down cards' for Red/Green but no AC sweeps seat markers/other face-down cards for a non-Blue choice. | Add to S02: Given Green chosen, When every screen that can show a face-down card is visited, Then none draws the Blue or logo back [REQ-102.5] |
| J-E01-E01-S03#AC5-duplicate | E01 | weaver | E01-S03#AC5 vs E01-S01#AC5 | Both ACs check the face-down card accessible name (REQ-102.6); S03 is a settings-accessibility story and this AC is about table cards. | Keep one check in S01 for Blue and extend S02 to cover all four backs; drop from S03. |
| J-E02-E02-S02#AC7-two-builds | E02 | weaver | E02-S02#AC7 | 'Played on v1.0.0 and on this build' cannot be an automated test in this repo (DoD requires an automated test). | Rewrite: Given a scripted seeded session with a lone wrong fold, When the Session Report is opened, Then error count = N, rate = X%, leak list = [...] (values recorded from v1.0.0) [REQ-104.7] |
| J-E02-E02-S04#AC4-vague | E02 | weaver | E02-S04#AC4 | 'Disappears about 0.6 s after it closes' has no tolerance, unlike REQ-103.3's +/-0.1 s. | State 0.6 s (+/-0.1 s) and that the remaining time is exactly 1.0 s minus time shown before opening. |
| J-GLOBAL-TASK-15.1-ships-before-nonblocking | GLOBAL | weaver | TASK-15.1 (M1) vs TASK-15.4 (M2) | The check panel ships in M1 and goes live on Pages before 15.4 guarantees it takes no focus, does not block clicks, announces 'Correct fold' and respects reduce-motion. Skeleton value is real, but a deployed panel could swallow clicks for 1.0 s. | Move the non-blocking/no-focus ACs (REQ-103.5) into TASK-15.1, leaving announce and reduce-motion in 15.4, or note the interim risk explicitly. |
| J-GLOBAL-TASK-14.2-multiple-capabilities | GLOBAL | weaver | TASK-14.2 (E01-S02) | One story mixes the picker UI, persistence, mid-session application, Green/Red art, Logo draw and a contrast check (8 ACs, 2 REQs, REQ-102.1/.2/.4/.7). Also the radio-group semantics for the swatches live only in TASK-14.4, so 14.2 can ship an inaccessible picker. | Split the Green/Red art + contrast into its own story or move it to TASK-14.1; build the radio-group role in 14.2 and keep 14.4 for keyboard/touch/outline checks. |
| J-GLOBAL-TASK-15.2#AC7-not-testable | GLOBAL | weaver | TASK-15.2#AC7 | 'Played on v1.0.0 and on this build' cannot be an automated test in CI of the new build only. | Rewrite with exact values: Given a scripted session with N wrong lone preflop folds, When the Session Report is opened, Then error counts, rates and leak stats equal the recorded v1.0.0 fixture values [REQ-104.7]. |

## LOW
| ID | Scope | Owner | Location | Finding | Fix |
|---|---|---|---|---|---|
| J-E01-E01-S03-retrofit | E01 | weaver | E01-S03 | Radio-group semantics, check mark and keyboard use are split from S02 as a retrofit; S02 swatches ship without them (milestone m-4 both, so tolerable). | Optionally note in S02 that swatches are built as a radio group so S03 only verifies; or merge. |
| J-E02-E02-S04-multi-capability | E02 | weaver | E02-S04 | One story bundles four independent behaviours (modes/speeds, hint, Leave table, Settings pause); AC1 largely repeats E02-S01#AC4. | Acceptable as hardening; consider splitting Leave table/Settings pause from mode/hint verification. |
| J-E02-E02-S02#AC2-minor-seed | E02 | weaver | E02-S02#AC2 | No seeded hand/cards given for a Minor-error lone fold, unlike AC1 (pocket aces). | Name the seeded hand that grades Minor. |
| J-GLOBAL-DoD-tags-false-claim | GLOBAL | weaver | DoD item 'Stories that add or change a screen' tagged REQ-101.10, REQ-103.6 | Global DoD item carries tags REQ-101.10 and REQ-103.6 on every story (e.g. TASK-14.1, 15.2) though it asserts only axe zero violations, not keyboard use or a 'Correct fold' announcement; the real coverage is TASK-14.4#AC4 and TASK-15.4#AC3. | Remove the clause tags from the generic DoD item or split it into clause-specific DoD items on the stories that own them. |
| J-GLOBAL-priority-flat | GLOBAL | weaver | All eight stories | All stories are Priority High, including TASK-15.1 which also covers a Should (REQ-105) and a11y stories; no signal of relative importance beyond milestones. | Set M2 polish stories (TASK-14.4, 15.3, 15.4) to Medium if desired. |
