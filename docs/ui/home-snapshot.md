# Home: the Last session snapshot (TASK-2.16, REQ-003, REQ-044.7)

When at least one Session Report is stored, Home shows a `Last session` panel after the Main menu (beside it on
wide screens, below it on narrow ones). It summarises the most recently ended session and reopens its report.

- `src/table/home-snapshot.ts` (headless): `findLatestReport(values)`, `homeSnapshot(report)` and the
  `LatestReportReader` interface.
- `src/storage/hand-store.ts`: `latestReport()` ([reports.md](../storage/reports.md)).
- `src/ui/home/HomeScreen.tsx`: the panel (`lastSession`, `onOpenReport`). `src/ui/App.tsx`: the read and the
  open handler.

## What the panel shows

A labelled region (`<section aria-labelledby>`) with the heading `Last session`, then:

| Part                | Example                                   | Source (all from the stored report)                                            |
| ------------------- | ----------------------------------------- | ------------------------------------------------------------------------------ |
| Line                | `Cash · 6 players · $4/$8`                | `gameType` (`Cash` / `Sit-and-go`), `players`, `stake` (cash only)             |
| Hands tile          | `214`                                     | `handsPlayed`                                                                  |
| BB/100 tile         | `+2.7`                                    | the report screen's BB/100 tile (`reportView`), cash only                      |
| Major errors /100   | `6.1`                                     | the report screen's Major errors /100 tile (`rateTiles`)                       |
| Top leak            | `Top leak: Calling too often on the turn` | the first leak the report screen lists (`sessionLeaks(leakCounts)`), or `none` |
| Open session report | a native button styled as a link          | opens this stored report                                                       |

Because every value goes through the same functions as the Session report screen, each one equals the reopened
report's value. `Top leak: none` shows when the session had no leak (a leak needs 8+ spots with 40%+ errors).
The storyboard's relative date (`· yesterday`) is not shown.

Omissions, never made-up values:

- **Sit-and-go:** the line is `Sit-and-go · <n> players` with no stake, and there is no BB/100 tile. The
  finishing position comes with TASK-5.9.
- **Reports stored before TASK-10.4** (no `errors`): no Major errors /100 tile. **Before TASK-10.5** (no
  `leakCounts`): no Top leak line.

## Which report

The latest valid stored report: the latest `endedAt`, ties going to the later `startedAt`, then the greater
`sessionId`. A paused session has no report, so it never appears here, even when it is newer. Stored values that
fail `parseSessionReport` are skipped and each is logged as `Session report could not be read`.

## When it is read

Home reads the reports store every time it is shown, after any table write still running (as for Resume
session), so after Leave table and Back to Home it shows the session just ended. While the read is pending, or if
it fails (logged as `Last session could not be read`), no panel is shown and the rest of Home works. A result is
only shown on the Home it was read for. Reports are write-once, so `Open session report` opens the report read
for that Home without reading again; it adds no history entry.

## Not yet

- With no stored report Home shows no panel. The first-use message is TASK-2.17.
- The sit-and-go finishing position is TASK-5.9.

## Tests

- `tests/table/home-snapshot.test.ts`: `findLatestReport` and `homeSnapshot` against the report screen's values.
- `tests/storage/latest-report-store.test.ts`: `latestReport()` over `fake-indexeddb`.
- `tests/ui/home-snapshot.acceptance.test.tsx`: the panel markup, and Home unchanged without a report.
- `e2e/home-snapshot.spec.ts` (every push, Chromium and WebKit): the seeded snapshot, a newer paused session,
  Open session report also after a relaunch, and unreadable stored reports.
