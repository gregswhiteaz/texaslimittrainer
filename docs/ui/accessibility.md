# Accessibility sweep (TASK-13.11)

Every screen should be readable and operable during long sessions (REQ-057.1) and show only play money
(REQ-061.1). `e2e/a11y-sweep.spec.ts` walks the app through 24 screens, dialogs and states in Chromium and
WebKit. At each one it runs axe with its default rule set and fails on any serious or critical violation, then
runs the play-money check (`docs/ui/play-money.md`). The sweep is part of the default `npm run e2e`, so every CI
e2e job runs it and a violation fails the workflow.

## Swept states

| Test                                         | States                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| splash while loading and after a load error  | `splash:loading`, `splash:load-error`                                                                                                                                                                                                                                                                                                                |
| Home on first use and with the update notice | `home:first-use`, `home:update-notice`                                                                                                                                                                                                                                                                                                               |
| migration error screen                       | `migration-error`                                                                                                                                                                                                                                                                                                                                    |
| every screen and dialog of a session         | `home:resume`, `statistics`, `settings`, `reset-data-dialog`, `game-config:cash`, `game-config:sit-and-go`, `end-session-dialog`, `settings-dialog`, `save-failed-dialog`, `bust-dialog`, `table:my-turn`, `table:hint`, `leave-dialog`, `table:review-open`, `table:review-closed`, `ending`, `session-report`, `home:snapshot`, `unexpected-error` |

The Table states run under a paused clock, so bots never act during a scan (`axeWithPausedClock`). The ending
screen is held open by holding the session's final write. The update notice is shown by storing an older app
version and reloading. States owned by other stories (the storage warning, sit-and-go play, Statistics with
data, settings-save failures) are checked in those stories' own specs.

## Server

The sweep runs on the CSP-free production build at port 4173. The Table and splash states need `blob:` workers
(paused-clock axe timers, delayed worker replies, a failing advice worker), which the CSP build at 4174 blocks.
The two builds differ only in the CSP `<meta>`, and `e2e/privacy.spec.ts` proves a full session on 4174 reports
no CSP violation.

## Failure messages

`checkState(page, state, clock)` in `e2e/support/a11y-sweep.ts` stops at the first failure and names the state:

```
Accessibility check failed on table:review-open:
axe: 1 serious/critical violation(s)
- button-name (critical): Buttons must have discernible text — button
```

```
Play-money check failed on fixture-deposit: "Deposit"
```

Two fixture tests prove both messages: a page with an unlabelled button and a page with a Deposit button.

## Adding a state

1. Register a new screen or dialog in `SCREEN_LIST` (`e2e/support/screen-list.ts`).
2. In `every screen and dialog of a session`, reach the screen and call `check('<screen-id>')`, or
   `check('<screen-id>:<variant>')` for a named variant. Use the paused clock only where nothing is due.
3. The test ends with `expect(sweptScreenIds(states)).toEqual(SCREEN_LIST.map((e) => e.id))`: every
   `SCREEN_LIST` id must be the part before `:` of at least one checked state, so a registered screen that is
   not swept fails the sweep.
4. States reached outside the session flow (launch screens, error screens) get their own test calling
   `checkState(page, '<state>', 'real')`.
