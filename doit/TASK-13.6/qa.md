# TASK-13.6 Q&A (2026-11-30)

## Q-1 AC#6: how to migrate stored hand records with no `decisions` field
Recommended A: step 5→6 adds `decisions: []` and `unreviewable: true` to each such record that then parses; nothing else changes. Reversible field change, no data loss, atomic; bumps the DB to version 6 (one-way for older builds).
**Answer: A — chosen by the user** (autopilot stopped here because the version bump is irreversible; the user approved option A on 2026-11-30).

## Q-2 AC#1: per-store schema version
Recommended: the single IndexedDB database version, reported per store by `schemaVersions()`. Nothing new persisted.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-3 Unreviewable legacy hands in the "Major errors per 100 hands" chart
Recommended: yes, they count as hands with 0 major errors; no stats code or trend-summary format change.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-4 Version 5 → 6 re-pins in 7 locked tests (owners TASK-10.1, 12.12, 2.10, 2.16, 12.2, 2.11, 11.12) and 6 unlocked ones
Recommended: approve; each edit only re-pins the version number and keeps every check.
**Answer: auto-accepted (recommended)** (follows from the user's Q-1 = A). Listed for the user's review.
