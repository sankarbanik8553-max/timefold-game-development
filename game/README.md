# TIMEFOLD — The World That Changes

Cinematic 2.5D adventure-puzzle platformer (Three.js + TypeScript + Vite + Rapier), for web/itch.io and
Android (Capacitor). Current state: **Chapters 1–5 (Levels 1–13)** are playable: The Ancient Forest,
Sunken Ruins, Crystal Canyons, Abandoned City and Echo Caverns. Chapter 1: find the Time Core (L1), learn Echo Sight (L2), recruit Aerin
(L3) and cross the Fracture Rift (L4), with hidden places, memories, relics, data logs and Time Shards.
Chapters 6–8 (Levels 14–20) are not built yet and are shown as "In development". The **Waystone Trials**
preview (`?level=trials`) still lends Aerin, Kael and Nyra for a session.

## Run
```bash
npm install
npm run dev          # http://localhost:5173  (?level=1..13|trials · ?quality=low|medium|high)
npm test             # Vitest unit + headless physics traversal
npm run build        # typecheck + production build → dist/
npm run smoke        # Playwright end-to-end playthrough of the built game (needs build first)
npm run smoke:lag    # Playwright: nothing may freeze the game during play (needs build first)
npm run smoke:touch  # Playwright touch-controls test on an emulated phone (needs build first)
npm run smoke:trials # Playwright run of the Waystone Trials: recruit, switch, abilities (needs build first)
npm run smoke:campaign # Playwright: New Game → Time Core → Next Level → Continue → Chapters (needs build first)
npm run package:itch # → release/TIMEFOLD_ITCHIO.zip
```

## Controls
| | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Move | A/D, ←/→ | left stick zone | left stick |
| Jump | Space | ▲ | A |
| Time Shift | T or Left Shift | ⟲ | RB |
| Ability (Echo Sight / Grow / Hold / Spark) | Q | ✦ | Y |
| Interact | E | hand button | X |
| Characters (at waystones; 1–4 to pick) | C | 👥 | LB |
| Pause | Esc / P | ❚❚ | Start |

## Docs
See `docs/` — start with `DEVELOPMENT_STATUS.md`, `VISUAL_REFERENCE_GUIDE.md`, `GAME_DESIGN.md`.

Not affiliated with any Roblox project; this repository never touches one.
