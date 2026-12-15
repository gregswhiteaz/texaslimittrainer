# Q&A log — Bot Bluffing

## Stage 1 — Interrogator (2026-12-14)
- Q-1: Which bluff types? Options: continuation bets / semi-bluffs with draws / river bluffs with missed draws / check-raise bluffs. **Answer: continuation bets, semi-bluffs, river bluffs (all three recommended); check-raise bluffs not chosen.**
- Q-2: Adapt bluffing to the user's habits? **Answer: "No, fixed per style (Recommended)".** REQ-029.2 (bots never use observed stats) stays.
- Q-3: Should advice account for bot bluffs? **Answer: "Yes, update the advice (Recommended)"** (range model includes bluffs; not per-style reads).
- Q-4: Teaching? **Answer: label bluffs at showdown + bluff-catching tip in review (both recommended).** Not chosen: bluff stats page, advice suggesting the user bluff.
- Q-5: Maniac? **Answer: "Make its bluffs hand-aware (Recommended)"**: keep its high betting rate, bluff with draws/air/scare cards instead of at random, retune to its current bands.
- Q-6: Per-style plan (Rock strong semi-bluffs only; TAG all three near balanced; Station never)? **Answer: "Yes, as proposed (Recommended)".**
- Q-7: Settings switch? **Answer: "No switch, always on (Recommended)".**
- Q-8: Scope? **Answer: "Everywhere (Recommended)"**: cash + Sit & Go, heads-up to full ring.

## Stage 2 — Solidifier (2026-12-14)
- Facts given before Q-9..Q-12: range model (REQ-035.5) already keeps Draw on a bet (assumes semi-bluffs) but drops Air; on the river busted draws still count as Draw; ranges are unweighted (equity engine has no weights), so bluffs are modelled by keeping a set portion of Air combos.
- Q-9: Style targets (TAG river bluff share 8–20%, HU c-bet 60–80%; Maniac river 25–50%, c-bet 80–95%, ≤3 opponents; Rock no river bluffs; Station zero; REQ-027 bands unchanged)? **Answer: "Accept targets (Recommended)".**
- Q-10: Advice bluff assumption? **Answer: "Balanced share (Recommended)"**: Air (incl. missed draws on the river) at 1/(P+2) of a bettor's kept range; draws unchanged; style-independent.
- Q-11: Bluff-catching tip scope? **Answer: "River decisions only (Recommended)".**
- Q-12: Old replay codes may replay differently? **Answer: "Acceptable (Recommended)".**
- Q-13: Bots area REQ-110, REQ-111, REQ-112 as drafted? **Answer: "Confirm all three".**
- Q-14: Advice area REQ-113, REQ-114? **Answer: "Confirm both".**
- Q-15: Review area REQ-115 (Must), REQ-116 (Should)? **Answer: "Confirm both".**
- Q-16: REQ-117 speed as Should? **Answer: "Confirm as Should (Recommended)".**

## Stage 3 — Weaver questions (2026-12-14)
- Q-17 (REQ-115.4): "<rank> high" rank? **Answer: "Bot's highest hole card (Recommended)".**
- Q-18 (REQ-115.6): label placement? **Answer: "Under \"Shown at showdown\" (Recommended)".**
- Q-19 (REQ-116.3): raise amount in tip? **Answer: "The extra chips Ben put in (Recommended)"**: raise-to minus raiser's earlier river chips, against the pot before the raise.
- Q-20: technical clarifications (w = pot incl. bet, r = c/(w+c); fractional P unrounded; "1 in n" halves up; tie order high card → second card → suit)? **Answer: "Accept all four (Recommended)".**
- Q-21 (E01 weaver): c-bet denominator = raiser's chance to bet first; scare/acting-last factors multiply, capped at 1; REQ-114.3 counts calls of bot bets or raises, result = net chips from call to hand end in big bets. **Answer: "Accept all three (Recommended)".**

## Stage 4 — Judge round 1 (2026-12-14)
- Q-22 (REQ-116): tip unit in Sit & Go? **Answer: "Same unit as the rest of the review (Recommended)"** → REQ-116.8.
- Q-23 (REQ-110.7): acting last? **Answer: "No one left to act after the bot (Recommended)"**, checked to or facing a bet.
- Q-24 (vision G-4/Rock wording)? **Answer: "Align the vision to the requirements (Recommended)"**: G-4 drops WTSD/W$SD; Rock = flush draws and open-ended straight draws.
- Q-25 (REQ-110.4, from TASK-16.8 build measurements, 2026-12-15): should the Maniac's river bluffs and continuation bets skip the fold-chance check? **Answer: "yes"** → baseline v1.4.
