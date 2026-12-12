# Requirements traceability matrix

Clauses covered: 40/40

| Clause | Requirement text | Covered by |
|---|---|---|
| REQ-101.1 | Settings shows a Card back setting with exactly four choices, in this order: Logo, Blue, Green, Red. | TASK-14.2#AC1 |
| REQ-101.2 | Each choice is shown as a small swatch drawn with the same art the table uses for that back, with its name (Logo, Blue, Green, Red) as visible text or accessible name. | TASK-14.2#AC1, TASK-14.2#AC2 |
| REQ-101.3 | The swatches form one radio group named "Card back"; exactly one is selected, and the selected one is marked by an outline and a check mark, not by colour alone. | TASK-14.2#AC1, TASK-14.4#AC1 |
| REQ-101.4 | Selecting a swatch saves the choice immediately, with no separate Save step, like the other settings (original REQ-050). | TASK-14.2#AC4 |
| REQ-101.5 | On a fresh install or after the user's data is cleared, the Card back is Blue. | TASK-14.3#AC1, TASK-14.3#AC2, TASK-14.2#AC3 |
| REQ-101.6 | A stored settings record saved before this change (no card back field) loads with Card back Blue, and its other settings keep their stored values. | TASK-14.3#AC3 |
| REQ-101.7 | The chosen Card back survives closing and reopening the app. | TASK-14.2#AC5 |
| REQ-101.8 | Each swatch's touch target is at least 44 × 44 CSS px. | TASK-14.4#AC2 |
| REQ-101.9 | A Card back change made from the Settings overlay during a session applies to face-down cards from the next screen update (original REQ-050.5). | TASK-14.2#AC6 |
| REQ-101.10 | The swatches can be reached and selected with the keyboard alone (Tab into the group, arrow keys to move, Space to select). | TASK-14.4#AC3 |
| REQ-102.1 | The Blue, Green and Red backs each have a white border on all four sides and, inside it, a diagonal diamond lattice: lighter lattice lines on a field of the chosen colour. | TASK-14.1#AC1, TASK-14.5#AC1 |
| REQ-102.2 | The lattice has 8 to 12 diamonds across the card's width and is the same pattern for all three colours; only the colour changes. | TASK-14.1#AC2, TASK-14.5#AC2 |
| REQ-102.3 | The pattern is left-right and top-bottom symmetrical. | TASK-14.1#AC3, TASK-14.5#AC3 |
| REQ-102.4 | The Logo choice draws the v1.0.0 logo back unchanged. | TASK-14.3#AC4 |
| REQ-102.5 | Every face-down card in the app (opponents' hole cards and any other face-down card) uses the chosen back; no screen keeps the old back. | TASK-14.1#AC1, TASK-14.1#AC4, TASK-14.2#AC7 |
| REQ-102.6 | A face-down card's accessible name stays "Face-down card" for every back. | TASK-14.1#AC5, TASK-14.2#AC8 |
| REQ-102.7 | The white border's contrast against the table felt is at least 3:1, so a Green back on green felt still shows a clear card edge. | TASK-14.1#AC6, TASK-14.5#AC4 |
| REQ-102.8 | The back art is original vector artwork (a generic lattice), not a copy of any commercial deck's back design, and adds no image download. | DoD-global#5, TASK-14.1#AC7, TASK-14.1#DoD1, TASK-14.5#AC5 |
| REQ-103.1 | When the user's first decision of a hand is Fold, made preflop, and its grade is Correct, the check panel appears at the moment of the fold, before the bots finish the hand. | TASK-15.1#AC1 |
| REQ-103.2 | The check panel is square (equal width and height) with rounded corners, a black background, and a green check mark centred in it; it is centred horizontally and vertically over the table. | TASK-15.1#AC3 |
| REQ-103.3 | The check panel stays visible for 1.0 s (±0.1 s), then disappears. | TASK-15.1#AC4 |
| REQ-103.4 | The next hand is never dealt while the check panel is visible; apart from that the auto-deal timing is unchanged (dealt 1.5 s after the result, original REQ-024.3). | TASK-15.1#AC5, TASK-15.5#AC2 |
| REQ-103.5 | The check panel does not take keyboard focus and does not block clicks or taps on the controls beneath it. | TASK-15.1#AC7, TASK-15.1#AC8 |
| REQ-103.6 | When the check panel appears, a screen reader announces "Correct fold" through a polite live region. | TASK-15.4#AC1 |
| REQ-103.7 | When the operating system's reduce-motion setting is on, the check panel appears and disappears with no fade or scale animation. | TASK-15.4#AC2 |
| REQ-103.8 | The check panel behaves the same in cash games and Sit & Go, at Rapid and Realistic speed. | TASK-15.3#AC1 |
| REQ-103.9 | A Correct lone preflop fold made after viewing a hint still shows the check panel. | TASK-15.3#AC2 |
| REQ-103.10 | A fold forced by Leave table (original REQ-004.8) shows no check panel. | TASK-15.3#AC3 |
| REQ-103.11 | A hand in which the user made any decision other than a single preflop Fold shows no check panel. | TASK-15.1#AC6 |
| REQ-103.12 | While the Settings overlay is open, the check panel's 1.0 s timer is paused with the rest of play, and it resumes when the overlay closes (original REQ-050.8). | TASK-15.5#AC1, TASK-15.5#AC2 |
| REQ-103.13 | The check panel appears within 100 ms of the user's Fold click or key press. | TASK-15.1#AC2 |
| REQ-104.1 | When a lone preflop fold is graded Minor error or Major error, the Hand Review panel opens when the hand ends, with one entry for the fold showing its grade, advice and explanation. | TASK-15.2#AC1, TASK-15.2#AC2 |
| REQ-104.2 | The panel opens even when the "Open the Hand Review panel after every hand" setting is off. | TASK-15.2#AC2 |
| REQ-104.3 | The next hand waits for Deal next hand (original REQ-024.2); no auto-deal timer runs. | TASK-15.2#AC3 |
| REQ-104.4 | No check panel is shown for a Minor or Major lone preflop fold. | TASK-15.2#AC4 |
| REQ-104.5 | This amends original REQ-043.12 and REQ-024.3: the Hand Review is skipped only after a Correct lone preflop fold. | TASK-15.2#AC5 |
| REQ-104.6 | This amends original REQ-043.11: no grade summary badge is shown after a Correct lone preflop fold; after a wrong lone preflop fold the panel is open, so no badge is shown either. | TASK-15.2#AC6 |
| REQ-104.7 | A wrong lone preflop fold is counted in the session's error rates and leak statistics exactly as before; only what the table shows changes. | TASK-15.2#AC7 |
| REQ-104.8 | The same rule applies in cash games and Sit & Go, at Rapid and Realistic speed. | TASK-15.2#AC8 |
| REQ-105.1 | The existing opt-in throughput check (original REQ-024.6: 200 hands at Rapid with a scripted user folding every hand in under 60 minutes, auto-open off, every fold graded Correct) still passes. | DoD-global#6, TASK-15.1#DoD1 |
