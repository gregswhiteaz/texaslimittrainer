# TASK-5.10 Q&A (autopilot, 2026-11-30)

## Q-1 How to add sit-and-go hands to the on-demand million run (cost check passed)
Recommended (a): switch `million-lineups.yml` to `npm run playtest:million -- --games`.
- **Split:** 500,000 cash and 500,000 sit-and-go hands, across Mixed, Tough and Soft line-ups and table sizes 2–10.
- **Locked test:** one expected string changes in TASK-6.9's locked `tests/ci/million-lineups-workflow.acceptance.test.ts`.
- **Cost:** the job drops from about 13.7 to about 11.6 of its 30 minutes. Fewer minutes are used, there is no plan or limit change, and the run stays on-demand only, with no schedule.
- **Trade-off:** that job now proves 500k cash line-up hands per dispatch instead of 1M. `million.yml` still proves 1M cash hands, and `--lineups` can still be run.
**Answer: auto-accepted (recommended).** Listed for the user's review, including the trade-off.
