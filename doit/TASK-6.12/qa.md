# TASK-6.12 Q&A (autopilot, 2026-11-28)

## Q-1 Must seat 1 of a per-seat list be `tag`? (D-1)
Recommended: yes. Seat 1 is the user seat, which plays TAG and is never replaced. A list that puts another style at seat 1 gets the list error.
**Answer: auto-accepted (recommended).**

## Q-2 CLI interface and texts (D-2, D-3; spec §5, A-3, A-7)
Recommended: approve as written. This covers:
- the per-seat list error text
- the `--styles`-with-list error
- the USAGE changes
- `npm run playtest:million -- --strength`: 300,000 hands by default over the three tables, at most 100,000 hands per shard, seeds 42 and up. It prints pooled rows and one `TAG strength … PASS|FAIL` line per table, and exits 1 unless all pass.
**Answer: auto-accepted (recommended).**

## Q-3 How AC#2 (five Maniacs, REQ-030.2) is met, given TAG measured -3.85 BB/100 (lower bound -5.08) at seed 42 over 100k hands (D-5)
Recommended: option B, split it out.
**Answer: auto-accepted (recommended).** The orchestrator applied it as follows:
- Created **TASK-6.32 "Make TAG beat a table of five Maniacs"** (parent TASK-6, m-2, depends on TASK-6.12). It carries the REQ-030.2 run as AC#1, plus these ACs:
  - the style bands on seeds 42, 7 and 1234 and the golden spots stay green
  - every rule change is justified
  - the Rocks and Calling-stations runs still pass
  - if the bands and the Maniac bar can't both be met, the user decides whether to revise REQ-030.2
- Removed the old AC#2 from TASK-6.12 with `--remove-ac 2`. TASK-6.12's ACs are now:
  - #1 Calling stations
  - #2 Rocks
  - #3 list validation
  - #4 shard pooling
- In its `--strength` mode this task still runs the Maniac table and reports it. The command exits non-zero while the Maniac table FAILs, and the story doc records that result.

## Q-4 Strength workflow: nightly or on demand? (D-4)
Recommended: manual dispatch only (`workflow_dispatch`, like `style-bands.yml`). This spends no Actions minutes unless someone runs it.
**Answer: auto-accepted (recommended).**
