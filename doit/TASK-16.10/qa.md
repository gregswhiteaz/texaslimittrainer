# TASK-16.10 Q&A (autopilot)

## Q-1: Where does the audit run?
Options: (a) inside every `--check-styles` run, violations fail the style check and exit 1 (Recommended); (b) a new `--audit-bluffs` flag; (c) every playtest run.
**Answer: auto-accepted (recommended)** — (a). Not a user decision. Prototype: 0 violations over 36,032 bluffs (100k Mixed seed 42), so no existing check-styles run changes exit code.

## Q-2: Output text
Options: recommended summary `Bluff audit: <n> bluffs audited, <v> violations` (singular for 1) after the `Bluff limits:` lines; per-condition `Bluff audit violation: hand <h>, player action <a>, seat <s> <style> <reason>, <condition> condition: <detail>`; at most 20 lines then `Bluff audit: <k> more violations not listed`; help clause before "; the bands are judged". Alternatives: reuse `Outside band:` prefix; first violation only.
**Answer: auto-accepted (recommended)** — as recommended. Not a user decision.

## Spec Detective notes
- Assumptions A-1..A-10 accepted as written.
- Scope concern "unrecorded bluffs" stays Not doing (0 measured); below the value bar, no follow-up.
