# TASK-13.8 Q&A (autopilot, 2026-12-01)

## Q-1 Home notice text and presentation
Recommended: one line `Updated to version <x>` as `<p class="home-update" role="status">` between header and menu, single template string; stays until the user leaves Home that launch; no dismiss button.
**Answer: auto-accepted (recommended).**

## Q-2 AC#7 (data newer than this version) screen
Recommended: heading `A newer version of TLH Trainer is needed`; text `Your data was saved by a newer version of TLH Trainer than this one.` and `Nothing was changed. Close TLH Trainer and open it again, or reload the page, to get the latest version.`; no controls (matches TASK-13.7 Q-3).
**Answer: auto-accepted (recommended).**

## Q-3 When a running app looks for a new version
Recommended (A): rely on the browser's own checks (register() each launch + navigations); no app code, no timers. A version built mid-session downloads at the next launch and applies at the one after.
**Answer: auto-accepted (recommended).** Listed for review: option B (update() on visibilitychange, ~10 lines, no timer) would apply a new build one launch sooner.

## Q-4 Stored last-run version
Recommended: meta key `appVersion`, value `{ version: '<x>' }`, written on every launch whose version differs (incl. fresh install); Reset clears it.
**Answer: auto-accepted (recommended).**

## Q-5 Locked e2e/last-config.spec.ts (TASK-2.10) :213-215 — meta values all keyed ['granted']
Recommended (A): skip the `appVersion` key in that loop; the test's point (nothing stored on Cancel) stays.
**Answer: auto-accepted (recommended).**

## Q-6 Locked e2e/reset-data.spec.ts (TASK-12.4) :331, :343-345 — meta exactly [['persistentStorage',{granted:true}]]
Recommended (A): filter the `appVersion` entry before comparing; :337 (meta empty after reset) still holds.
**Answer: auto-accepted (recommended).**

## Orchestrator note for the user's review (not a spec change)
package.json version is `0.0.0` and the user rebuilds locally without bumping it, so in practice the "Updated to version" notice will not appear unless the version is bumped. Raised in the final report; no change in this story.

## Q-6 addendum (D-7 b1/b2): e2e/reset-data.spec.ts :131 launch() poll keys → ['appVersion','persistentStorage']; :268 expected sorted keys gain 'appVersion'
Same file/owner/purpose as Q-6 (re-pin for the new meta record; no assertion removed).
**Answer: auto-accepted (recommended).**
