# TASK-12.8 changes

- `src/ui/settings/SettingsScreen.tsx` — `withBotBanter` helper and the `Bot banter` checkbox, last control of Display (D-1, D-2).
- `src/ui/table/useBanter.ts` — fourth parameter `enabled` (default `true`): off shows and logs no bubble, still marks events seen (D-3).
- `src/ui/table/Table.tsx` — `botBanter` prop (default `true`) passed to `useBanter` (D-4).
- `src/ui/table/TableScreen.tsx` — accepts and forwards `botBanter` (D-4).
- `src/ui/App.tsx` — passes `(settings ?? DEFAULT_SETTINGS).botBanter` to the Table (D-4, A-1).
- `tests/ui/bot-banter.acceptance.test.tsx` — new: SPEC-01, SPEC-02, SPEC-05, SPEC-06, SPEC-12.
- `tests/ui/bot-banter.test.tsx` — new: SPEC-03, SPEC-04.
- `e2e/bot-banter.spec.ts` — new: SPEC-08, SPEC-09.
- `e2e/bot-banter-replay.spec.ts` — new: SPEC-07; runs on every push (Q-2 reverses A-6), plays to first bubble hand + 5, 60 s timeout, imports `headerHand` from `e2e/support/hand-records.ts`.
- `package.json` — unchanged in net effect: the replay spec is not in the `e2e:slow` script (Q-2 reverses A-6).
- `e2e/settings.spec.ts` — D-5 (1): `Bot banter` added to the control list and Tab order.
- `tests/ui/settings-overlay.acceptance.test.tsx` — D-5 (2): overlay input count 6 → 7.
- `tests/ui/opponent-styles.acceptance.test.tsx` — D-5 (3): Display checkbox count 1 → 2.
- `docs/ui/navigation.md` — "Display: Bot banter (TASK-12.8)" paragraph (SPEC-13).

No new dependencies.
