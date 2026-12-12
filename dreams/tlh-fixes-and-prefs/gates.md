# Coverage gates — tlh-fixes-and-prefs

| # | Gate | Status | Requirements produced | Notes |
|---|---|---|---|---|
| 1 | Purpose & goals | Clear | G-1..G-3 | Every REQ traces to a goal |
| 2 | User classes & permissions | N/A (single local user, no accounts) | — | |
| 3 | Scope boundary | Clear | Out of scope + waiting room | S-1 out; off switch and all-correct check out |
| 4 | Glossary | Clear | Glossary | |
| 5 | Entities × CRUD × lifecycle | Clear | REQ-101.4–.7 | Settings record: read/update only, default on create, migration for missing field; no delete beyond clearing data |
| 6 | Events × states | Clear | REQ-103, REQ-104 | Fold × grade {Correct, Minor, Major} × auto-open {on, off} × mode × speed; forced fold; Settings overlay during panel; multi-decision hands |
| 7 | Edge & error cases | Clear | REQ-101.6, REQ-103.9–.12 | Old stored settings, hinted fold, forced fold, overlay pause |
| 8 | Business rules | Clear | REQ-103.1, REQ-104.1, REQ-104.7 | Grading unchanged; stats unchanged |
| 9 | Data | Clear | REQ-101.5–.7 | One new settings field, default Blue, migration |
| 10 | Interfaces | Clear | REQ-101, REQ-102, REQ-103.2 | UI only; no external systems |
| 11 | Non-functional sweep | Clear | REQ-105, REQ-101.8/.10, REQ-103.5–.7/.13, REQ-102.7/.8 | Sweep recorded in requirements.md |
| 12 | Constraints | Clear | REQ-102.8, DoD | Existing stack; original art |
| 13 | Assumptions | Clear | A-1, A-2 | |
| 14 | Risks & TBDs | Clear | — | No TBDs |
| 15 | Operations & lifecycle | N/A (ships via the existing GitHub Pages deploy and PWA update notice; no new operations) | — | |
