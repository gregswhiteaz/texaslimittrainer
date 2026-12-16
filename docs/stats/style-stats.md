# Style stats (REQ-045)

`src/stats/style-stats.ts` is the one definition of the five style stats used by the Session Report, the
opponent stats panel, range scaling and the bot style-band checks. It is pure and headless: it imports only
engine types.

## Formulas

All values are percentages from 0 to 100, unrounded. A stat is `null` when its denominator is 0.

| Stat       | Numerator                                    | Denominator                         |
| ---------- | -------------------------------------------- | ----------------------------------- |
| VPIP       | hands with a voluntary preflop call or raise | hands dealt in                      |
| PFR        | hands with a preflop raise                   | hands dealt in                      |
| Aggression | postflop bet + raise actions                 | postflop bet + raise + call actions |
| WTSD       | hands that reached showdown                  | hands that saw the flop             |
| W$SD       | hands that won chips at showdown             | hands that reached showdown         |

## Counting rules

- **Dealt in**: the seat appears in `hand.seats`. A seat that wasn't dealt in adds nothing.
- **Blinds**: posting a blind (`small-blind`, `big-blind`) is never voluntary. A blind that folds is not VPIP.
- **Big-blind check**: a big blind checking its option (a preflop `check`) is not VPIP.
- **Small-blind completion**: the completion is recorded as a preflop `call`, so it is VPIP.
- **Aggression is postflop only**: each `bet` or `raise` on the flop, turn or river adds 1 aggressive; each
  `call` adds 1 passive. Checks and folds don't count. Every action counts, not every hand, and short all-in
  raises and calls count as raises and calls. Preflop raises count toward PFR only.
- **Saw the flop**: the board has at least 3 cards and the seat did not fold preflop. A seat all-in preflop
  that gets a runout saw the flop, even with no flop action.
- **Reached showdown**: the hand ended by showdown and the seat never folded. This includes seats that mucked,
  which are missing from `result.showdown`.
- **Won at showdown**: the seat reached showdown and is a winner with a positive amount in any
  `result.awards` entry: main pot, side pot or a split share. An uncalled bet given back (`result.returned`)
  is not winnings.

## API

```ts
handStyleCounts(hand: StatHand, seat: SeatNumber): StyleCounts // one hand
addStyleCounts(a: StyleCounts, b: StyleCounts): StyleCounts // field-by-field sum
styleCounts(hands: Iterable<StatHand>, seat: SeatNumber): StyleCounts // sum over hands
EMPTY_STYLE_COUNTS // all zeros
styleStats(counts: StyleCounts): StyleStats // { vpip, pfr, aggression, wtsd, wsd }
formatStat(value: number | null): string // '—' for null, else e.g. '33%'
NO_STAT // '—' (U+2014)
```

`StatHand` needs `seats` (each with `.seat`), `actions` (`ActionRecord[]`), `board` and a non-null `result`.
Counts can be summed as hands arrive, so a caller can keep a running total per seat or per style.

### With a session `CompletedHand`

A `CompletedHand` is already a `StatHand`:

```ts
const stats = styleStats(styleCounts(completedHands, seat));
formatStat(stats.vpip); // '23%' or '—'
```

### With playtest `PlayedHand`s

Adapt each hand and skip hands with no result:

```ts
let total = EMPTY_STYLE_COUNTS;
runPlaytest(options, (h) => {
  const { result } = h.final;
  if (result === null) return;
  const hand = { seats: h.record.seats, actions: h.final.actions, board: h.final.board, result };
  total = addStyleCounts(total, handStyleCounts(hand, seat));
});
```

### In the playtest CLI

Every `npm run playtest` run (not replay mode) prints a `Style:` line per seated bot style with VPIP, PFR and
aggression to one decimal, summed with `handStyleCounts`/`addStyleCounts` and computed with `styleStats`
(`src/playtest/style-check.ts`). With `--check-styles` each value is compared with its REQ-027 band (inclusive,
after rounding to 0.1), the mixed-spot action counts are listed, and the run exits 1 if a stat is outside its band
or a mixed spot that came up at least 10 times used only one action; a mixed spot seen 1 to 9 times is listed as
`Not judged (fewer than 10 decisions): <style> <spot>` and does not fail the check (REQ-028 fit criterion,
TASK-6.30). All-TAG 3-seat `--check-styles` exits 0 over 100,000 hands (seed 42).

REQ-027 judges these bands over 100,000 hands:
`npm run playtest -- --hands 100000 --lineup mixed --size 6 --check-styles`. Shorter runs can fail from sample
noise rather than tuning: a rare mixed spot may be used only one way, and a stat that sits
near a band edge can land just outside it. For example, 2,000-hand runs in TASK-6.24 showed Rock VPIP 7.7–7.9%
against its 8% floor, TAG PFR 13.7–13.9% against its 14% floor and Rock aggression 56.1–56.2% against its 55%
ceiling. Read a short-run failure as a hint and confirm it with a 100,000-hand run.

TAG's aggression band ends at 66%, the same ceiling as the 6-max and full-ring healthy ranges, since TASK-7.46.
All-TAG play at 3 seats measures 62.0% over 100,000 hands (seed 42, TASK-16.7), inside the 45–66% band; it was
65.2% before TAG called more after REQ-113 (TASK-17.1).

Bluff figures (TASK-16.6, REQ-111.8, REQ-112.2): every run (not replay mode) also prints a `Bluff stats:` line and
then one `Bluffs: <style>, …` line per seated style, just before `Style stats:`. They count the harness bet records
(`src/playtest/bluff-check.ts`) of the same seats the style lines count (bot seats only with a line-up; hands with a
violation count for nothing). Each line gives the continuation-bet bluff, semi-bluff and river bluff counts and:

- river bluff share: river bluffs / river bets, value and bluff (river raises are not counted);
- heads-up c-bet rate: flops where the style made the last preflop raise, had exactly one live opponent (all-in
  counts as live) and no one had bet the flop before its first flop action; the share of those where it bet;
- pure bluffs won without showdown: continuation-bet and river bluffs whose hand ended by a fold with the bluffer
  among the winners, each bluff counted on its own;
- mean break-even fold rate: the plain mean of bet / (pot + bet) over the same pure bluffs.

Shares are rounded to one decimal and read `n/a` when the denominator is 0. Every line ends with
`(reported, no pass bar)`: the profit figures (won without showdown, mean break-even fold rate) are printed only,
except TAG's on an all-TAG 6-max cash `--check-styles` run (TASK-16.12, REQ-112.1). That line ends `(REQ-112.1 pass
bar: won without showdown must be at least the mean)`, and when the one-decimal share is below the one-decimal mean
(or either is `n/a`) the run adds `Outside band: TAG pure bluffs won without showdown 19.9% (199/1000), must be at
least the mean break-even fold rate 20.0% (REQ-112.1)` and fails the style check (exit 1); an equal share passes.
Mixed and every other run report the figures only (REQ-112.2). Over 100,000 all-TAG hands TAG's share is about
36.5% against a mean of 17.9% (seeds 42, 7 and 1234).

Bluff bands (TASK-16.7, REQ-111.1): on an all-TAG 6-max cash `--check-styles` run (no `--lineup`, `--size 6`),
TAG's river bluff share must be 8–20% and its heads-up c-bet rate 60–80% (`STYLE_BANDS.TAG`, inclusive, after
rounding to 0.1). Each judged figure prints with its band, e.g. `river bluff share 11.0% (…) (band 8.0-20.0%)`; a
figure outside its band, or `n/a`, adds a line such as `Outside band: TAG river bluff share 7.9% (band
8.0-20.0%)` after the style `Outside band` lines and fails the style check (exit 1). On a Mixed 6-max cash
`--check-styles` run (`--lineup mixed`, `--size 6`; TASK-16.8, REQ-111.3) the Maniac's river bluff share must be
25–50% and its heads-up c-bet rate 80–95% (`STYLE_BANDS.Maniac`), judged the same way. Other runs (no
`--check-styles`, other sizes, other line-ups and per-seat lists, Sit & Go) print the bluff lines without bands.

Bluff limits (TASK-16.9, REQ-111.2): the Rock semi-bluffs only by betting, so on every `--check-styles` run with a
Rock seat (any line-up, size or game) the line `Bluff limits: Rock, continuation-bet bluffs 0, river bluffs 0,
semi-bluff raises 0 (each must be 0)` prints right after the `Style:` lines. Any of those counts above 0 adds a
line such as `Outside band: Rock semi-bluff raises 1 (must be 0)` and fails the style check (exit 1). Runs without
`--check-styles`, or with no Rock seat, print no limits line. A semi-bluff raise is a `semi-bluff` bet record whose
action is a raise. The Calling station never bluffs (TASK-16.14, REQ-111.5): `calling-station.json` authors
zero continuation-bet, semi-bluff and river-bluff probabilities, and every `--check-styles` run with a Calling
station seat fails (exit 1) on any Calling station continuation-bet bluff, semi-bluff or river bluff with a line
such as `Outside band: Calling station semi-bluffs 1 (must be 0)`. It prints no limits line; its counts are on its
`Bluffs:` line. The all-TAG pure-bluff pass bar (TASK-16.12, REQ-112.1) is described
under Bluff figures above.

Bluff audit (TASK-16.10, REQ-110): every `--check-styles` run (`src/playtest/bluff-audit.ts`) checks each recorded
bluff (a bet record whose reason is not `value`) against its hand log and prints `Bluff audit: <n> bluffs audited,
<v> violations` right after the `Bluff limits:` lines (after the `Style:` lines when there are none). Hands with an
invariant violation are not audited. Each broken condition adds a line `Bluff audit violation: hand <h>, player
action <a>, seat <s> <style> <reason>, <condition> condition: <detail>` and fails the style check (exit 1); at most 20
are listed, then `Bluff audit: <k> more violations not listed`. The eight conditions:

- `record`: the logged player action must match the record's seat, street and action, and the record's style (the
  line-up's seat, TAG without one), hand class (the seat's cards and the board so far), live opponents (no earlier
  fold), bets on the street, earlier check on the street and break-even fold rate (chips added ÷ all chips so far
  plus those, within 1e-9) must equal what the hand log gives;
- `style-rule`: the style has the rule with a probability above 0, and only styles that may semi-bluff raise do;
- `bluff-type`: a c-bet is the last preflop raiser's first flop bet, a semi-bluff a flop or turn bet with no bet
  yet or a raise of exactly one bet, a river bluff a river bet with no bet yet;
- `hand-class`: Air for a c-bet, a Draw for a semi-bluff, Air or a Draw for a river bluff;
- `live-opponents`: at most 2 (3 for the Maniac);
- `check-raise`: the seat had not checked on the street;
- `fold-chance`: for c-bets and river bluffs, the recorded fold chance meets the break-even fold rate (the bot's
  1e-9 tie tolerance); the Maniac's c-bets and river bluffs are exempt (REQ-110.4 v1.4);
- `value-decision`: the recorded value decision is check, call or fold, and a bluff rule's action is a bet or raise.

The fold chance and value decision need the bot's own view and advice, so they come from the record.

## Display

`formatStat` shows `—` when the denominator is 0 (for example W$SD before any showdown) and otherwise the
whole-number percent (`Math.round`). Callers that compare against limits (such as the bot style bands, which
round to 0.1) use the unrounded `styleStats` values. Minimum-sample labels such as "not enough data" belong to
the screens that show the stats.
