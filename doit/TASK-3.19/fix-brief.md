# Fix brief — TASK-3.19 (judge round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. SPEC-04 failed
- Expected: The SPEC-04 test fails if the formatter starts reading the machine/browser locale (e.g. delegates to toLocaleString()/Intl default locale).
- Actual: A formatter delegating to toLocaleString() passes every shipped test on an en-US machine; the LANG/LC_ALL stub has no effect on formatting.
- Observed via: unit test run against a mutated scratch copy of the formatter; child process with LANG=de_DE.UTF-8

## 2. [HIGH] J-1-01
- Problem: Expected: the SPEC-04 verification fails when the formatter's output depends on the machine or browser locale. Actual: a formatter that returns n.toLocaleString() passes all shipped tests on an en-US machine; setting LANG/LC_ALL inside the running test process does not change Node's default locale, so that part of the test can never fail.
- Expected fix: Make the locale-independence check able to fail: exercise the formatter under a genuinely German default locale (e.g. a child process launched with LANG/LC_ALL=de_DE.UTF-8) or with Number.prototype.toLocaleString / Intl.NumberFormat replaced by German-style output, and assert '$1,240' / '1,500' still come out. Product code needs no change.

