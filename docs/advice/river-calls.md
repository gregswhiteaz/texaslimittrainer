# River calls against bot bets (REQ-114.3)

## The question

The bots bluff on the river (REQ-110). When the hint tells the user to call a bot's river bet or raise, does that
call pay? The playtest flag `--check-river-calls` measures it.

## What the check does

With `--check-river-calls`, seat 1 stops playing TAG and plays the advice engine's recommended move at every
decision: `recommend(view, { opponentRanges: 'actions', observedOpponents })`, the same advice the hint shows
(`userAdvice` in `src/playtest/advice-check.ts`). It uses neither the bots' cheaper equity budget nor the bluff
rules.

The observed-stats snapshot mirrors the hint: one entry per other seat with at least one counted hand. Each
finished hand adds its counts (hands with an invariant violation add nothing). In a cash line-up run, a bot that
ends a hand on 0 chips is replaced before the next hand, so its seat's counts are forgotten straight away and the
new bot starts with none, as in the app. Sit-and-go counts carry across sit-and-goes.

The flag needs `--lineup`, so every other seat is a bot. Without the flag seat 1 plays TAG exactly as before and
the output does not change. Seat 1's `Bot:` row keeps its `User, TAG` label.

## Counting a call

- Every river `call` by seat 1 is one counted call. In limit hold'em a call always faces a bet or raise, and with a
  line-up every other seat is a bot.
- Two river calls in one hand (call, a bot raises, call again) count twice. The first call's result includes the
  second call's chips.
- A call's result, in big bets, is

  ```
  (chips seat 1 wins at the end of the hand − chips seat 1 puts in from that call on, the call included) ÷ big bet
  ```

  "Chips won" is seat 1's share of every pot plus any uncalled bet returned to it. This equals seat 1's final
  stack minus its stack just before the call. Each call is divided by its own hand's big bet, so sit-and-go levels
  mix correctly.

- Example ($10/$20): seat 1 calls a $20 river raise and wins a $200 pot: (200 − 20) / 20 = +9.0. Seat 1 calls a $20
  river bet and loses: −20 / 20 = −1.0.

Because the whole pot counts, "mean at least 0" is the pot-odds break-even of the call, not a profit on the whole
hand. The bar is lenient: in a spec-time prototype, an advisor that called only the river hands the advice folds
still scored +1.37 big bets per call over 5,000 hands, so the check can't detect river over-folding.

## The figures and the pass bar

The report gives the number of counted calls, their mean and a 95% confidence interval:
`mean ± 1.96 × s / √n`, with `s` the sample standard deviation (n − 1), the same formula as the `Bot:` lines. The
interval is `n/a` with fewer than 2 calls.

The check passes when the unrounded mean is at least 0 (REQ-114.3). The interval is reported, not judged. With no
counted calls the mean is `n/a` and the check fails. A failing check makes the run exit 1; it combines with
`--check-styles` and `--check-advice`, and any failing check gives exit 1.

## Running it

```
npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-river-calls
```

This takes about 9.5 minutes (about 5.7 ms per hand, most of it the full-budget advice for seat 1). It is not part
of `npm test`, `npm run test:slow` or CI. The fast acceptance test `tests/playtest/river-calls.acceptance.test.ts`
runs the same command at 600 hands and checks it against an independent recount.

## Measured figure

Mixed 6-max cash, seed 42, 100,000 hands (TASK-16.15 build, 568 s, exit 0):

```
River calls: seat 1 follows the advice, 2687 river calls of a bot bet or raise, mean +2.28 big bets per call, 95% CI +2.10 to +2.46 (result = seat 1's net chips from the call to the end of the hand)
River call check: passed (REQ-114.3: mean at least 0)
```

`Invariant violations: 0`, `Bots replaced: 916`.
