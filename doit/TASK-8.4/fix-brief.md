# TASK-8.4 fix brief (build block resolved: qa.md D-build-1)
1. In e2e/hint-labels.spec.ts, SPEC-07 checks 1280×720 only, with default and wide fonts. Remove the 390×844 viewport and its resize workaround comment.
2. Delete blocked.json.
3. Run these one after another: e2e/hint-labels.spec.ts (both browsers), e2e/hint.spec.ts, e2e/table.visual.spec.ts, then npm test, lint and typecheck.
