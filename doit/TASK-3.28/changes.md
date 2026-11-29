# TASK-3.28 changes

- `src/ui/styles.css` — hand-result band always stacks (column, 4 px gap); title gets a 16 px line height; the TASK-3.26 `:has(Pot winners)` rule is removed; Winners and Shown hands items become a two-line grid (nowrap text column, cards spanning both lines), with the `·` separator hidden visually (SPEC-01..03, D-1).
- `e2e/result-lines.spec.ts` — new acceptance spec: one-line spans in real scenes, A-1 worst-case strings, and side-pot fit with Deal next hand, each under the default, wide (Verdana) and mono fonts (SPEC-01, SPEC-02, SPEC-03).
- `e2e/side-pot-result.spec.ts` — locked (TASK-3.26), unlocked by the orchestrator: `a single-pot result stays on one row` replaced by `a single-pot result puts Hand over above the Winners list` (SPEC-04, Q-1). No other line changed.

No new dependencies.

Deleted: 38 spec-phase scratch screenshots that the spec commit (076fd0b5) added to the repo root by mistake. The task says to leave no screenshots in the repo:
- `shot-new-default-shown-hands-chromium.png` — deleted (scratch screenshot)
- `shot-new-default-shown-hands-webkit.png` — deleted (scratch screenshot)
- `shot-new-default-side-pot-held-chromium.png` — deleted (scratch screenshot)
- `shot-new-default-side-pot-held-webkit.png` — deleted (scratch screenshot)
- `shot-new-dejavu-shown-hands-chromium.png` — deleted (scratch screenshot)
- `shot-new-dejavu-shown-hands-webkit.png` — deleted (scratch screenshot)
- `shot-new-dejavu-side-pot-held-chromium.png` — deleted (scratch screenshot)
- `shot-new-dejavu-side-pot-held-webkit.png` — deleted (scratch screenshot)
- `shot-old-default-shown-hands-chromium.png` — deleted (scratch screenshot)
- `shot-old-default-side-pot-held-chromium.png` — deleted (scratch screenshot)
- `shot-old-dejavu-shown-hands-chromium.png` — deleted (scratch screenshot)
- `shot-old-dejavu-shown-hands-webkit.png` — deleted (scratch screenshot)
- `shot-old-dejavu-side-pot-held-chromium.png` — deleted (scratch screenshot)
- `shot-old-dejavu-side-pot-held-webkit.png` — deleted (scratch screenshot)
- `w-side-default-shown-hands-chromium.png` — deleted (scratch screenshot)
- `w-side-default-shown-hands-webkit.png` — deleted (scratch screenshot)
- `w-side-default-side-pot-held-chromium.png` — deleted (scratch screenshot)
- `w-side-default-side-pot-held-webkit.png` — deleted (scratch screenshot)
- `w-side-mono-shown-hands-chromium.png` — deleted (scratch screenshot)
- `w-side-mono-shown-hands-webkit.png` — deleted (scratch screenshot)
- `w-side-mono-side-pot-held-chromium.png` — deleted (scratch screenshot)
- `w-side-mono-side-pot-held-webkit.png` — deleted (scratch screenshot)
- `w-side-wide-shown-hands-chromium.png` — deleted (scratch screenshot)
- `w-side-wide-shown-hands-webkit.png` — deleted (scratch screenshot)
- `w-side-wide-side-pot-held-chromium.png` — deleted (scratch screenshot)
- `w-side-wide-side-pot-held-webkit.png` — deleted (scratch screenshot)
- `w-stacked-default-shown-hands-chromium.png` — deleted (scratch screenshot)
- `w-stacked-default-shown-hands-webkit.png` — deleted (scratch screenshot)
- `w-stacked-default-side-pot-held-chromium.png` — deleted (scratch screenshot)
- `w-stacked-default-side-pot-held-webkit.png` — deleted (scratch screenshot)
- `w-stacked-mono-shown-hands-chromium.png` — deleted (scratch screenshot)
- `w-stacked-mono-shown-hands-webkit.png` — deleted (scratch screenshot)
- `w-stacked-mono-side-pot-held-chromium.png` — deleted (scratch screenshot)
- `w-stacked-mono-side-pot-held-webkit.png` — deleted (scratch screenshot)
- `w-stacked-wide-shown-hands-chromium.png` — deleted (scratch screenshot)
- `w-stacked-wide-shown-hands-webkit.png` — deleted (scratch screenshot)
- `w-stacked-wide-side-pot-held-chromium.png` — deleted (scratch screenshot)
- `w-stacked-wide-side-pot-held-webkit.png` — deleted (scratch screenshot)
