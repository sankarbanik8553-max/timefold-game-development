# More levels for the thin chapters

Asked for by the owner: every chapter gets at least five levels. The old levels stay exactly as they are; new ones are
added behind them and the numbers move up, so the order stays unbroken. Two levels per milestone.

| Chapter | Before | After | New |
|---|---|---|---|
| 1 Ancient Forest | 1–4 | 1–5 | 1 |
| 2 Sunken Ruins | 5–6 | 6–11 | 4 |
| 3 Crystal Canyons | 7–8 | 12–18 | 5 |
| 4 Abandoned City | 9–11 | 19–23 | 2 |
| 5 Echo Caverns | 12–19 | 24–31 | 0 |
| 6 Temporal Peaks | 20–27 | 32–39 | 0 |
| 7 Time Lab | 28–38 | 40–50 | 0 |
| 8 Final Timeline | 39–50 | 51–62 | 0 |

Milestones: A = Level 5 and the first new ruins level · B = two ruins levels · C = the last ruins level and the first canyon
level · D and E = two canyon levels each · F = two city levels.

## Number and stage

- **Number**: what the player sees. It comes from the place in one list (`src/config/levels.ts`) and moves when a level is added.
- **Stage**: how strong the enemies are and which skills are known. It is fixed for ever: an old level keeps its old number as
  its stage, a new level takes the stage of the level before it. So no old level gets harder or easier.
- **Saves** keep finished levels by id. An old save is moved over once; nobody loses a level, a star or a character.
