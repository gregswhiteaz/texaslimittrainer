# TASK-5.7 Q&A (autopilot, 2026-11-29)

No ask items. Spec Detective found nothing beyond the writer's assumptions A-1..A-7, all reversible, so nothing was asked.

## Deviation D-build-1 (SPEC-09 wording), accepted by the orchestrator
The spec says the report text contains no `$`, but the existing stat label "W$SD" sits on the report, and the spec forbids changing the report screen.
Accepted reading, which matches AC#6 ("no screen shows a prize or money amount") and A-6: no `$` in the header or the Result list, and no money amount (`/\$\s?\d/`) and no "prize" anywhere on the report.
