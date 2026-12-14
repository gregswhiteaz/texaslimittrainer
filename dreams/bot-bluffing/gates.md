# Coverage gates — bot-bluffing

| # | Gate | Status | Requirements produced | Notes |
|---|---|---|---|---|
| 1 | Purpose & goals | Clear | G-1..G-6 | Every REQ traces to a goal |
| 2 | User classes & permissions | N/A (single local user, no accounts) | — | User cannot see unshown cards (REQ-115.5) |
| 3 | Scope boundary | Clear | Out of scope + waiting room | Check-raise bluffs, adaptation, per-style reads, switch, old-replay exactness out; bluff stats, user-bluff advice waiting |
| 4 | Glossary | Clear | Glossary | Bluff, value decision, P, fold share, scare card defined |
| 5 | Entities × CRUD × lifecycle | N/A (no new stored entity; REQ-110.11 harness record is in-memory only) | REQ-110.11, .12 | |
| 6 | Events × states | Clear | REQ-110.1–.5, REQ-115, REQ-116 | Street × bluff type × opponents × hand class × prior action; showdown shown/not shown; user owed / not owed on river |
| 7 | Edge & error cases | Clear | REQ-110.2/.3/.5, REQ-113.4, REQ-115.5/.7, REQ-116.5 | Check then bet; >2 opponents; too few Air combos; mucked cards; value bets |
| 8 | Business rules | Clear | REQ-110.4, REQ-113.1–.3, REQ-116.3 | Break-even, balanced share, combo count formula, tip formulas with examples |
| 9 | Data | Clear | REQ-110.6/.7, REQ-110.12 | Authored style data with justifications; no stored format change |
| 10 | Interfaces | Clear | REQ-111.8, REQ-115.6, REQ-116.2 | Playtest CLI report; review text |
| 11 | Non-functional sweep | Clear | REQ-117, REQ-110.8, REQ-113.3 | Sweep recorded in requirements.md |
| 12 | Constraints | Clear | REQ-110.8/.9, REQ-113.6, DoD | Determinism, import boundary, slow tests opt-in |
| 13 | Assumptions | Clear | A-1..A-4 | |
| 14 | Risks & TBDs | Clear | REQ-111.6, REQ-112, REQ-114 | Risks R-1..R-5 mitigated by measured bands; no TBDs |
| 15 | Operations & lifecycle | N/A (ships via the existing GitHub Pages deploy and update notice) | — | |
