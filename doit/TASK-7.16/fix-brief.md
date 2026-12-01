# TASK-7.16 fix brief 2 (build block resolved: qa.md Q-2)
1. FIRST, before any test or gate run, edit these two locked files, which are now unlocked:
   - tests/advice/table-sizes.acceptance.test.ts:219
   - tests/advice/postflop.test.ts:567 and :570
   In each comparison, make the expected value `{ ...rec, approximateLabel: approximateLabel(view.players.length) }`. Use the matching names in each file and import `approximateLabel` from src/advice/recommend.ts.
   Keep `toEqual` and `toStrictEqual` exactly as they are. Drop and loosen nothing.
2. Delete blocked.json.
3. Run `npm test` alone and confirm 0 failures. Typecheck and lint must be clean.
