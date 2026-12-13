# Navigation: screens, the Home control and browser Back/Forward

The app has six screens (plus the busy screen shown while a session ends, and the error screen), held in `App`'s state (`src/ui/App.tsx`). There are no URL routes, hash fragments
or deep links: the URL stays `/` on every screen.

| Screen         | Opened by                                                                                                    | Leaves to                                                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Home           | app start; Cancel / ← Home; the Table's Home control or browser Back; Leave table with 0 hands; Back to Home | New game → Game Config; Resume session → Table; Statistics → Statistics; Settings → Settings; Open session report → Session report |
| Game Config    | New game                                                                                                     | Start game → Table (asks first if a session is paused); Cancel / ← Home → Home                                                     |
| Table          | Start game (a new session); Resume session                                                                   | Home control or browser Back → Home; Leave table → Session report (or Home)                                                        |
| Session report | Leave table (after at least one completed hand); Open session report in Home's Last session panel            | View statistics → Statistics; Back to Home → Home                                                                                  |
| Statistics     | Statistics on Home; View statistics on the Session report                                                    | ← Home → Home                                                                                                                      |
| Settings       | Settings on Home (also opens over the Table from its header, see below)                                      | ← Home → Home                                                                                                                      |
| Error screen   | any unexpected error (TASK-13.1)                                                                             | Return Home → Home                                                                                                                 |

Each return to Home moves focus to Home's `TLH Trainer` heading.

**Statistics (TASK-11.1).** Home's Main menu always ends with `Statistics` (after Resume session when one is
shown). It opens the Statistics screen with its `Statistics` heading focused; `← Home` returns to Home. The
screen reads the stored hands each time it opens, after any hand write still running, and writes nothing. See
[trends.md](../stats/trends.md).

**Settings (TASK-12.1).** Home's Main menu always ends with `Settings`, after Statistics. It opens the Settings
screen with its `Settings` heading focused: `← Home`, then the sections Play, Display and Your data (Your data
says that hands, sessions and statistics are stored only in this browser, with no backup), then
`Version <x>`, where `<x>` is `package.json`'s `version` inlined at build time (`__APP_VERSION__` in
`vite.config.ts`, read as `APP_VERSION` from `src/ui/app-version.ts`). `← Home` returns to Home. Settings adds
no history entry.
Each time Settings opens, App reads the recorded persistent-storage answer (TASK-12.9, see
[persistent storage](../storage/persistent-storage.md)). When it is not granted or unknown (no valid record, or
the read failed), Your data ends with one amber line, `This browser can clear your history if it runs low on
storage.` (`<p class="settings-storage-warning">`, no role, not focusable); when it is granted there is no warning.

**Reset all data (TASK-12.4).** Your data ends with a `Reset all data…` button, after the data paragraph and the
storage warning. It opens a modal confirmation, `Delete all your data?`, which says every session, hand, report,
statistic and setting stored in this browser will be permanently deleted and that there is no backup. Its
buttons are `Cancel` (focused) and `Delete everything`. Cancel, Enter on the focused Cancel, or Escape closes it,
deletes nothing and puts focus back on `Reset all data…`. `Delete everything` disables both buttons (Escape is
ignored meanwhile), waits for any table write still running, then clears every store in one transaction (see
[settings.md](../storage/settings.md#reset-all-data-task-124)). App then resets its settings, last configuration,
action-log preference and persistent-storage answer and shows Home in its first-use state: the `No sessions yet`
message, no Last session panel, no Resume session, heading focused. If the delete fails, the dialog stays open
with `Your data could not be deleted, so nothing was changed.` (`role="alert"`) and both buttons enabled again.
The same button is in the Settings overlay over the Table: there the reset dialog opens on top of the overlay,
Escape closes only the reset dialog, and `Delete everything` also deletes the active session (no report is
written), leaves the Table's history entry and opens Home. Reset is the only way the app deletes data.

On Settings and Statistics `← Home` follows the h1 in the DOM (CSS `order: -1` still shows it first), so one
Tab (`Alt+Tab` in WebKit) from the focused heading reaches `← Home` (TASK-12.10).

**Play: Default speed (TASK-12.5).** The Play section starts with a `Default speed` group of two native
radios, `Rapid` and `Realistic`, Rapid on a fresh install. Like the Display checkbox, the radios are disabled
until App has read the settings at launch, and each change is saved at once. The choice applies from the next
Game Config shown (its Speed starts at the default, never at the last session's speed); a running or paused
session keeps its own speed. A native radio group is one Tab stop; the arrow keys change the choice.

**Play: Open the hand review panel after every hand (TASK-12.6).** After the Default speed group the Play section
has a native checkbox, `Open the hand review panel after every hand`, checked by default. It is disabled until
App has read the settings at launch, and a change is saved at once as `autoOpenReview`. The Table reads it when
each hand ends, so a change applies from the next hand end: off, a reviewed hand shows the grade summary badge
instead of the panel (see [review.md](review.md)).

**Display: Deck colours (TASK-12.7).** The Display section starts with a `Deck colours` group of two native
radios, `Two-colour` (default) and `Four-colour`, saved at once as the boolean `fourColourDeck` (no storage
change). Like the other controls, the radios are disabled until App has read the settings at launch. App wraps
every screen in `DeckColoursContext.Provider` with the saved choice (two-colour while loading), so every card at
the table, in the result lines and in the Hand Review panel draws in that mode; no call site passes a `deck` prop.
The group is part of the shared Settings content, so a change made in the overlay over the Table redraws the
cards of the hand in progress at once. A native radio group is one Tab stop; the arrow keys change the choice.

**Display: Card back (TASK-14.2).** Directly after Deck colours comes a `Card back` group of four native radios
(`name="card-back"`) in the order of `CARD_BACKS`: `Logo`, `Blue` (default), `Green`, `Red`. Each label holds the
radio, a swatch and the name. The swatch is `CardBackSwatch` (`src/ui/cards/PlayingCard.tsx`), the table's
half-size `<CardBack size="small" />` art for that back inside an `aria-hidden` wrapper, so each radio is named
only by its choice name and a swatch is not announced as a face-down card. Selecting one saves `cardBack` at once
(no storage change); the radios are disabled, with Blue checked, until App has read the settings at launch. App
wraps every screen in `CardBackContext.Provider` with the saved choice, so every face-down card follows it, and a
change in the overlay over the Table redraws the face-down cards of the hand in progress at once. The chosen
swatch is marked without colour (TASK-14.4): a 3px light outline around its art (CSS on the checked radio's next
sibling, `.card-back-preview`) and a round black badge with a green check mark on its top-right corner, which
`CardBackSwatch` renders only when `selected`. The badge is `aria-hidden`, takes no focus and lets clicks through,
so names, Tab order and the 44 x 44 radios are unchanged; Tab reaches the checked radio, the arrow keys move and
select, and each choice saves at once.

**Display: Show opponent styles at the table (TASK-12.2).** After the Card back group the Display section has
one native checkbox, `Show opponent styles at the table`, checked by default. It is disabled until App has read the settings at launch.
Each change is saved at once (see [settings.md](../storage/settings.md)). Unchecked, every bot seat at the table
shows its name and stack without the style label and its `·` separator; the user's seat and every other seat
field are unchanged. Style labels elsewhere (Game Config line-up, Session report, Statistics) are not affected.
If a change cannot be saved, the checkbox goes back to the stored value and a `role="alert"` line, `Your change
could not be saved, so the setting is unchanged.`, shows after the Settings header (TASK-12.11); it is not
focusable and clears on the next change or when Settings is opened again.
A change made on the Settings screen applies the next time a Table is shown (New game or Resume session). App
passes the value to the Table on every render, so a change made in the Settings overlay over the Table applies
at once, on the same hand (see [Settings over the table](#settings-over-the-table-task-123)).

**Display: Bot banter (TASK-12.8).** The last control of the Display section, after `Show opponent styles at the
table`, is one native checkbox, `Bot banter`, checked by default. It is disabled until App has read the settings
at launch, and each change is saved at once as `botBanter` (see [settings.md](../storage/settings.md)); a failed
save reverts it as above. App passes the value to the Table on every render. Turning it off removes any speech
bubble on screen at once and shows no bubble until it is turned back on; nothing is added to the 10-hand banter
cap while it is off. Turned back on, it applies from the next table event: events that already happened in the
hand never show. Banter words come from their own per-seat generator, so the setting never changes a bot's
decision. The same checkbox is in the Settings overlay over the Table.

**Last session (TASK-2.16).** When a Session Report is stored, Home shows a `Last session` panel after the Main
menu; its `Open session report` button opens that stored report on the Session report screen, with its heading
focused and no history entry. Back to Home and View statistics then work as after Leave table. See
[home-snapshot.md](home-snapshot.md).

**From the Session report (TASK-11.6).** The report ends with a right-aligned row: `View statistics` (outlined),
then `Back to Home`. Opening Statistics from the report resets the filters and grouping like Home's entry (All /
All / Every 500 hands), and its totals include the session that just ended. Leaving the report writes nothing,
because the report was saved before it was shown. There is no way back from Statistics to the report: `← Home`
returns to Home, which shows no Resume for the ended session.

## The Home control (REQ-004.9)

The Table header shows `Home`, then the Settings control, then `Leave table`. Choosing Home
**pauses** the session and opens Home, where Resume session shows it:

- The session is never ended: nothing is written, no `endedAt` is set and no report is created. The stored
  session record already is the state ready for the next hand (see
  [sessions.md](../storage/sessions.md#pause-from-the-table)).
- Between hands nothing is lost. Home waits for any hand write still running, so the count includes the hand
  just finished.
- In the middle of a hand, that unfinished hand is dropped exactly as when the app is closed: it has no record
  and no effect on stats. Resume deals the same hand number again from the stacks at the end of the last
  completed hand.

## Settings over the table (TASK-12.3)

The Table header's Settings control (a 44 × 44 gear named `Settings`, between `Home` and `Leave table`) opens the
Settings content in a modal dialog over the table: the heading `Settings`, a `Close` button, then Play, Display,
Your data and the version line (section headings are `h3` here). There is no `← Home`. It is only shown on the
App's Table (`settingsOverlay` prop); the test harnesses render the header without it. It is disabled while
leaving.

- **Not a pause, not an end.** Nothing is written, no history entry is added, no report is made, and the Table
  stays mounted behind the dialog. The stored session stays unended (`endedAt` absent or null).
- **Play is frozen while it is open.** No bot acts (a scheduled bot action and a worker reply in flight are
  dropped; after closing the bot waits a fresh pacing delay and makes the same decision). The next-hand wait and
  the sit-and-go end wait are suspended keeping their remaining time: opened 0.5 s into the 1.5 s auto-deal
  wait, the next hand is dealt 1.0 s after closing (`src/table/frozen-wait.ts`). The session clock stops and
  its refresh timer is off, so the shown and stored playing time leave out the time it was open. Bot speech
  bubbles keep their own expiry timers.
- **Changes apply at once.** A change goes through the same save as on the Settings screen. Hiding opponent
  styles takes effect behind the dialog, on the same hand. `Default speed` only sets the next Game Config; the
  running session keeps its speed. The auto-open review checkbox applies from the next hand end. A save failure shows the same `role="alert"` line under the dialog header;
  it clears the next time the overlay opens.
- **Focus.** On open the `Close` button is focused. Tab and Shift+Tab wrap inside the dialog. `Close` or Escape
  closes it (a click on the backdrop does nothing) and focus returns to the Settings control.
- **Storage warning.** Each open re-reads the persistent-storage answer (the overlay's `onOpen`); Your data
  shows the same `settings-storage-warning` line as the Settings screen when it is not granted or unknown
  (TASK-12.9).
- **Back.** Browser Back while it is open behaves as Back on the Table: it pauses to Home.

The Leave-now dialog freezes only bots and dealing, not the clock or the next-hand wait (TASK-10.2).

## Leave table ends the session (TASK-10.1, REQ-004.5)

Leave table (in the Table header and in the bust dialog) **ends** the session. The Table closes at once (it
steps back off its history entry, so no further hand is dealt) and an empty busy screen shows while App waits
for any hand write still running and then calls `endSession` ([reports.md](../storage/reports.md)). With at
least one completed hand the Session report opens, its `Session report` heading focused: the header line
(game, players, limits, hands) and the cash tiles Result, BB/100 and Rebuys, then `Back to Home`. With 0
completed hands the session is deleted and Home opens with no report. An ended session never shows in Resume.
If the session cannot be ended (TASK-13.15), the error is logged, nothing is changed and the busy screen
becomes `Session report not saved` (heading focused): `The session report could not be saved. Retry the save,
or go back to Home.`, with `Retry` and `Back to Home`. Retry ends the session again at the time it was left,
one attempt at a time (Retry is disabled while it runs, and focused again if it fails); when it works the
Session report opens, and the session is ended once. Back to Home leaves the session paused and resumable. The
same applies to See results and the sit-and-go timed end, which leave the table the same way.

**Leave table during a hand (TASK-10.2, REQ-004.7, REQ-004.8).** From the hand's deal until its result shows,
Leave table first opens a modal dialog, `Leave now? Your hand will be folded.`, with `Cancel` (focused) and
`Confirm`. Before the deal and once the result shows, Leave table ends the session at once, as above.

- While the dialog is open, play is frozen: no bot acts and no hand is dealt. `Cancel` (or Escape) closes it,
  returns focus to Leave table and the hand goes on with the same cards, stacks and player to act.
- `Confirm` folds the user's hand at once, even when a bot is to act, unless the user is all-in (the cards stay
  in to the showdown and the user is paid any pot won) or has already folded. The table shows the fold and the
  bots play the hand out. Meanwhile Home and Leave table are disabled, and no Hand Review, review badge, Deal
  next hand or bust dialog shows. No further hand is dealt.
- The hand is graded and stored like any completed hand, and once its write has settled the session ends as
  above, so its Session report counts it. If that write fails, the error is logged and the session still ends
  with the hands that were stored.
- The forced fold is not a decision: it has no grade and no entry in the hand record's `decisions`, so it never
  counts in error rates, hint usage or leaks. The record carries `forcedFold: true`
  ([hand-records.md](../storage/hand-records.md)).
- The forced fold forfeits every chip the user has put in. The chips stay in the pot and are never given
  back, even if no one called them. If the user held the top bet, the others need only match the highest bet
  of a player still in the hand (preflop, never less than the big blind), and later bets, raises and the
  four-bet cap count only the bets up to that amount (TASK-10.13 Q-1).

**The bust dialog (TASK-3.11).** When a cash hand ends with the user on $0, a modal `Out of chips` dialog
offers `Rebuy` and `Leave table`, and the page behind it (the header's Home and Leave table included) is inert.
Escape is ignored. Leave table in the dialog ends the session exactly like the header's Leave table and opens
its Session report. Browser Back at the dialog pauses to Home, and Resume session reopens the dialog.

**Continue on a bust (TASK-9.2).** When the Hand Review is held on a cash hand that left the user on $0, the
control under the table reads `Continue` instead of `Deal next hand`, also after Close review. Continue clears
the review and opens the `Out of chips` dialog; nothing is dealt until Rebuy. In a sit-and-go the control still
reads `Deal next hand` (`See results` comes with TASK-5.8).

## Start game with a paused session (TASK-2.7, REQ-004.4)

Start game checks storage first. If a session is paused (not ended), a modal `End your paused session?` dialog
opens over Game Config, which stays as it was:

- It reads `Starting a new game ends this paused session:`, the session's Home summary line (for example
  `Cash · 6 players · $4/$8 · 4 hands · paused`), and `Its Session Report will be saved.` or, with 0 completed
  hands, `It has no completed hands, so no report is saved.`
- Buttons: `Cancel` (focused) and `End session and start`. Cancel or Escape closes the dialog, changes nothing
  and returns focus to Start game.
- `End session and start` ends the paused session (its report is saved; a 0-hand session is deleted), also
  ends any older unended sessions ([reports.md](../storage/reports.md)), and then opens the Table for the new
  game. No Session report screen is shown. While it runs, both buttons are disabled and Escape is ignored. If
  the paused session cannot be ended, the error is logged, the dialog closes, focus returns to Start game and no game starts.

With no paused session, Start game opens the Table at once. New game, Resume session and Cancel / ← Home never
ask and never end anything.

## Browser Back and Forward (TASK-2.14 D-2, TASK-2.20, TASK-2.22)

Only opening the Table (Start game or Resume session) adds a history entry, `{ tlhTable: <key> }`, with a key
unique to that opening (32 hex characters from 16 `crypto.getRandomValues` bytes, so keys differ across loads
even under a faked clock; nothing else is stored in history). Home, Game
Config, Statistics, Settings and the Session report add no entries; Back on the Session report leaves the app.

- **Back on the Table** pauses to Home, exactly like the Home control.
- **Forward never reopens the Table.** Use Resume session. Forward onto the Table entry this page load pushed
  last steps straight back off it, so Home stays and one Back leaves the app (within one page load; for a
  reload, see below).
- **Back on Home or Game Config** leaves the app, to whatever page came before it. A session that was started
  stays paused, as when the app is closed.
- Leaving the Table in the app (Home control or Leave table) steps back off its entry, so the entry does not
  linger and a later Back leaves the app.
- **After a reload on the Table** the current entry is the earlier load's Table entry. Opening the Table while that
  earlier load's entry is current (Resume session, or Start game / `End session and start`) replaces it instead of
  pushing above it (TASK-2.22 D-1), so no stale Table entry remains: Home, then one Back leaves the app, and Back
  on the Table pauses to Home, then one more Back leaves the app. This load's own Table entry is only current
  while a Back from leaving the Table is still pending; opening the Table then pushes as usual, so that Back keeps
  its target.
- Stepping back from an earlier load's entry does not reload the page: after a reload, the earlier load's app and
  Table entries belong to the reloaded document. History entries cannot be deleted, though, so a reload on the
  Table followed by Back from Home **without** opening the Table again still takes two Backs (the first steps
  from the stale Table entry onto the app's entry and does nothing visible).
- Home and browser Back wait for any table write still running (the start record and hand writes) before
  reading the paused session, so the Resume count includes the hand just completed.

Example, starting from the page before the app:

```text
load the app            […, app*]
Start game              […, app, T1*]        push T1 (the last key this load pushed)
Back                    […, app*, T1]        popstate (state null) on the Table → pause to Home
Forward                 […, app, T1*]        popstate (T1) on Home, T1 is the last key → history.back()
                        […, app*, T1]        popstate (state null) on Home → ignored, Home stays
Back                    […*]                 leaves the app (one Back)
```

After a reload on the Table:

```text
reload (Home shows)     […, app, T1*]        a new load that has pushed nothing; the state is still {tlhTable: T1}
Resume session          […, app, T2*]        T1 is current → replaceState T2 (no push)
Home                    […, app*, T2]        closeTable: the state's key is T2 → history.back()
Back                    […*]                 leaves the app (one Back)
```

Back on the resumed Table instead: `[…, app*, T2]`, popstate (state null) → pause to Home; one more Back leaves
the app. A new game through `End session and start` replaces T1 the same way.

## Error screen (TASK-13.1, REQ-056.3, REQ-057)

`AppRoot` (`src/ui/AppRoot.tsx`, rendered by `src/main.tsx`) wraps `App` in an error boundary and listens for
`window` `error` and `unhandledrejection`. Any of these replaces the whole app with the error screen
(`src/ui/error/ErrorScreen.tsx`):

- a render, commit or effect error anywhere below it (for example a rejected or illegal bot decision, or a
  failure while the Session report mounts);
- a window `error` event that carries an error object. Events with `error: null` (cross-origin `Script error.`,
  Chrome's `ResizeObserver loop` notice) are ignored (A-1);
- any unhandled promise rejection, whatever its reason.

A failed decision grade is not one of these causes: each grade promise is marked handled when it is requested
(see "Failed decision grade" below).

The screen is not one of App's routes, so it adds no history entry. It shows the heading `Something went wrong`
(focused), one sentence, `The app hit an unexpected problem. Every completed hand is saved, and a paused session
resumes from its last completed hand.`, and a native `Return Home` button. It never shows the error's message,
stack or file names. The first error is logged once to the console as `Unexpected error`; errors while the screen
shows are ignored. Nothing is sent off the device or stored.

**Return Home** steps back off the Table's history entry if it is the current one (so a later Back leaves the
app), replaces the shared advice client if its worker has failed (a new worker starts warming at once, so a new
game works without a reload), and remounts App on Home with the `TLH Trainer` heading focused.

**Resume after an error.** Nothing is written or ended on an error, exactly as when the app is closed mid-hand
(REQ-004.2). Each completed hand is stored with the session record before the next hand is dealt, so Home (which
waits for any hand write still running) shows Resume session with the hands completed before the error. Resume
deals the unfinished hand's number again from the stacks at the end of the last completed hand; the unfinished
hand has no record. An error during hand 1 leaves the paused session with 0 hands; Home offers it for Resume ("0 hands · paused"),
as after a reload mid-hand 1, and Resume deals Hand #1. Only ending a session deletes a 0-hand session.
Offering a 0-hand paused session for Resume is a decided behaviour (TASK-13.13 Q-1).

**Failed decision grade (TASK-9.10).** Each user decision is graded by the advice worker when it is made. A grade
request that fails mid-hand does not show the error screen and is not an unhandled rejection
(`requestNewGrades` in `src/table/decision-grades.ts` marks each request handled). The hand plays to its result,
which stays on screen. At the hand end the record write fails and `Hand record could not be saved` is logged. No
Hand Review panel or review badge opens, and no further hand is dealt (Deal next hand does nothing). Leave table
and Home still work. The hand has no record, so Resume deals that hand number again. TASK-13.3 adds a visible
message with Retry for a failed write.

## Tests

- `tests/ui/table-home.acceptance.test.tsx`: the header's Home button, rendered only when `App` provides it.
- `e2e/home-control.spec.ts` (every push): the Home control between hands and in the middle of a hand.
- `e2e/history.spec.ts` (every push): Back and Forward on the Table, Back on Home and Game Config, and Back
  after a reload and Resume, all under the paused clock.
- `e2e/pause-history.spec.ts` (every push): Home and browser Back wait for a held session write (an init script
  from `e2e/support/hold-writes.ts` holds it open) before showing the paused hand count; the random history key;
  Back, Forward, then one Back leaves the app; and Back after a reload and Resume on the real clock.
- `e2e/reload-history.spec.ts` (every push): after a reload on the Table, Resume then Home, Back on the resumed
  Table, and a new game through `End session and start` then Home each leave the app with one Back from Home,
  with no page reload on the way.
- `e2e/home.spec.ts`: `history.length` is unchanged across New game, then Cancel or ← Home.
- `tests/ui/end-session-dialog.acceptance.test.tsx`: the dialog markup, shown only with a prompt.
- `e2e/new-game-confirm.spec.ts` (every push): the dialog, Cancel and Escape, Confirm, older sessions, a 0-hand
  session, and Start game with no paused session.
- `e2e/session-report.spec.ts` (every push): Leave table opens the Session report, Back to Home, and a 0-hand
  session opens Home.
- `tests/ui/home-snapshot.acceptance.test.tsx`, `e2e/home-snapshot.spec.ts` (every push): the Last session
  panel and Open session report, also after a relaunch.
- `e2e/statistics.spec.ts` (every push): Home → Statistics → Home, with focus on each heading.
- `tests/ui/home-settings.acceptance.test.tsx`, `tests/ui/settings.acceptance.test.tsx`: the Settings entry
  and the Settings screen markup and version line.
- `e2e/settings.spec.ts` (every push): Home → Settings → Home, Tab reach, Enter/Space, 44x44 targets, axe and
  the version line.
- `tests/ui/opponent-styles.acceptance.test.tsx`, `e2e/opponent-styles.spec.ts` (every push): the opponent
  styles toggle, its save and reload, and the seats with styles on and off, including a change made while paused.
- `tests/ui/default-speed.acceptance.test.tsx`, `tests/ui/settings-events.acceptance.test.tsx`,
  `e2e/default-speed.spec.ts` (every push): the Default speed radios, their save and relaunch, the next Game
  Config, a paused session that keeps its speed, keyboard use and the 1280x720 layout with wide fonts.
- `tests/ui/auto-open-review.acceptance.test.tsx`, `tests/ui/review-hand-scope.acceptance.test.ts`,
  `e2e/auto-open-review.spec.ts` (every push): the auto-open review checkbox, its save and relaunch, the badge or
  panel at hand end (also after a change in the overlay mid-hand), and no review held past its hand number.
- `tests/ui/deck-colours.acceptance.test.tsx`, `e2e/deck-colours.spec.ts` (every push): the Deck colours radios,
  their save and relaunch, keyboard use and the 1280x720 layout with wide fonts, four-colour cards at the table and
  in the review panel, a change in the overlay mid-hand redrawing the same hand, and no `deck` prop at any call site.
- `tests/ui/card-back-picker.acceptance.test.tsx`, `e2e/card-back-picker.spec.ts` (every push): the Card back
  radios and swatches, the default and loading states, the save at once and after a reload, every face-down card
  following each back with the name `Face-down card`, and a change from the overlay mid-hand.
- `tests/ui/card-back-marking.acceptance.test.tsx`, `e2e/card-back-marking.spec.ts` (every push): only the
  chosen Card back swatch has the outline and check mark (also while loading, in the overlay and in greyscale with
  3:1 contrast), the badge adds no name or Tab stop, every label and radio is at least 44 x 44 at 1280, 375 and
  320 px wide, and Tab, Right Arrow and Space choose and save Green.
- `tests/ui/error-screen.acceptance.test.tsx`, `tests/ui/unexpected-error.test.ts`,
  `tests/ui/advice-client-recovery.test.ts`: the error screen markup, which window events count, and the
  replacement of a failed advice client.
- `e2e/error-recovery.spec.ts` (every push): errors injected from a Playwright init script
  (`e2e/support/fault-injection.ts`, never in `dist/`) in a bot step, a worker failure, a rejected decision, the
  Session report's mount and outside React; Return Home, Resume from the last completed hand and a fresh
  worker for a new game.
- `e2e/error-recovery-history.spec.ts` (every push): after an error in hand 1, Return Home clears
  `history.state.tlhTable` and one Back leaves the app; Home offers the 0-hand paused session for Resume
  ("0 hands · paused") and Resume deals Hand #1.
- `e2e/grade-failure.spec.ts` (every push): a decision grade that fails mid-hand (the `reject-grade` fault)
  shows no error screen, raises no unhandled rejection, logs the failed save at the hand end, opens no review
  panel and deals no next hand.
- `tests/table/decision-grades-rejection.test.ts`, `tests/ui/review-pending.acceptance.test.tsx`: a rejected
  grade request is handled when requested yet still fails the hand end; pending grades show Deal next hand and
  no panel.
- `tests/engine/force-fold.acceptance.test.ts`, `tests/engine/force-fold-top-bet.acceptance.test.ts`,
  `tests/engine/force-fold.property.test.ts`: the forced fold, its dead money and the voided top bet, and
  several forced folds in one hand keeping every invariant.
- `tests/table/leave-mid-hand.acceptance.test.ts`, `tests/ui/leave-dialog.acceptance.test.tsx`: Leave table
  during a hand in the session and the dialog markup.
- `e2e/leave-mid-hand.spec.ts` (every push): the dialog, the freeze (checked after every worker reply), Cancel,
  Confirm while a bot is to act, and Confirm during hand 1.
