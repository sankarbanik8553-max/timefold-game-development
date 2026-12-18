# TIMEFOLD — game development

TIMEFOLD — *The World That Changes* — is a 2.5D time-shifting adventure platformer.

| Folder | What it is |
|---|---|
| [`game/`](game/) | The game: Three.js + TypeScript + Vite + Rapier physics, Capacitor-ready. Six playable levels across Chapter 1 (Ancient Forest) and Chapter 2 (Sunken Ruins), four characters, cinematic loading screen. See `game/README.md` and `game/docs/DEVELOPMENT_STATUS.md`. |
| [`website/`](website/) | The companion website: React + TypeScript + Vite. Lobby (Chrono Sanctum), world map, 50-level journey, 3D character profiles, settings, and the shared save with the game. See `website/docs/DEVELOPMENT_STATUS.md`. |

## Run locally

```bash
# game
cd game && npm install && npm run dev        # build: npm run build → game/dist

# website (plays the game from its own copy)
cd game && npm run build
cd ../website && npm install && npm run game:sync && npm run dev
```

Tests: `npm test` in each folder; browser checks in `game/scripts/*.mjs` (`npm run smoke`, `smoke:touch`, `smoke:loading`, …) and `website/scripts/e2e.mjs` (`npm run e2e`).

Art, sound and 3D models were generated with AI tools (ElevenLabs, ForgeGUI, Meshy); see each folder's `docs/ASSET_MANIFEST.md` for sources and the licence notes to check before publishing.
