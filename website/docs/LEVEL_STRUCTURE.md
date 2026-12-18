# Level structure

Approved allocation — **do not change without approval**. Enforced by `tests/data.test.ts`.

| # | Region | Levels | Count | Region status on the site |
|---|---|---|---|---|
| 1 | Ancient Forest | 1–4 | 4 | Developed |
| 2 | Sunken Ruins | 5–6 | 2 | Developed |
| 3 | Crystal Canyons | 7–8 | 2 | Coming soon |
| 4 | Abandoned City | 9–11 | 3 | Coming soon |
| 5 | Echo Caverns | 12–19 | 8 | Planned |
| 6 | Temporal Peaks | 20–27 | 8 | Planned |
| 7 | Time Lab | 28–38 | 11 | Planned |
| 8 | Final Timeline | 39–50 | 12 | Planned |
| | **Total** | | **50** | |

## Built levels (match the game build)

| Level | Name | Region | Notes |
|---|---|---|---|
| 1 | The Waking Grove | Ancient Forest | Tutorial |
| 2 | The Forest Gate | Ancient Forest | Echo Gate puzzle |
| 3 | The Thornwood | Ancient Forest | Aerin joins |
| 4 | The Heartwood | Ancient Forest | Chapter 1 ending |
| 5 | The Drowned Causeway | Sunken Ruins | |
| 6 | The Stillwater Vault | Sunken Ruins | Kael joins; chapter ending |

**Decision to confirm:** the brief listed Levels 1–4 as developed. Levels 5–6 were finished in the
game (Milestone 5a) before this site was started, so the site marks 1–6 as developed. Changing that
is one line in `src/data/levels.ts` and `regions.ts`.

**Scope difference to confirm:** the game's own design document (master prompt v3.0) plans 20 levels;
this site follows the website brief's 50. The two will need reconciling before Milestone 5 (connect to the game).

## Levels 7–50

Each has only its number, region and marker position. Name, objective, puzzle category, abilities,
collectibles and rewards show **"Not designed yet"**. No solutions are shown for any level.
