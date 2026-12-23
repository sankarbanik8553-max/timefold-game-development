# Development status

| Milestone | Scope | Status |
|---|---|---|
| 1 | Foundation, navigation, map, 8 regions, 50 nodes, selection, panels | ✅ Done (this build) |
| 2 | Player progress, completed/current/locked, persistence (IndexedDB) | ✅ Read from the game's own save |
| 3 | Character directory → replaced by the Characters section (see below) | Superseded |
| 4 | Editing, export/import, mobile polish | Not started |
| 5 | Connect to the game | ✅ Play Game / Play Level open the game at the chosen level |

## Milestone 1 — delivered
Interactive painted map with drag/pinch/wheel/buttons, region focus, info panels, back navigation,
responsive layout down to phones, honest Coming Soon pages, Chapters page, Settings (sound),
ElevenLabs art and sound, code animations respecting reduced motion, tests and docs.

## Characters section (brief v2.0) — 7 milestones
| # | Scope | Status |
|---|---|---|
| 1 | Characters page, nine records, roster/filters, showcase, tabs, recruitment box | ✅ Done |
| 2 | Reusable 3D viewer (GLB) + Meshy doc | ✅ Done — three.js viewer, drag to rotate, Full body / Close-up / Turntable, portrait fallback |
| 3 | Meshy models for Solaris, Vexa, Orion, Lyra, Darius | ✅ Done — rigged, idle + talk (175 Meshy credits) |
| 4 | Dialogue scripts + ElevenLabs voice guide | ✅ Done — 15 lines each for the five new characters |
| 5 | Voice audio | ✅ Done for the five new characters (75 clips, 2,351.5 ElevenLabs credits); Aaron, Aerin, Kael, Nyra not recorded |
| 6 | Ruby wallet, recruitment, ownership, saving | Ownership from the game save ✅; Ruby wallet not started |
| 7 | Animations, polish, mobile, testing | Not started |

## In the Android app (2026-12-23)
The Android app (`game/android`) opens on this lobby. `npm run build:app` copies the game build in and builds the site.
Inside the app the full-screen controls are hidden, Back closes a panel or returns to the lobby, and controls keep clear
of the camera cut-out. The corner logo is now the round TIMEFOLD emblem (`public/ui/timefold-emblem.webp`, made by
`game/scripts/make-logo.py`); the older wordmark file is kept but unused. Phones up to 760 px wide held sideways now
get the sideways lobby layout instead of the upright one.

## Lobby — the Chrono Sanctum (2026-12-18)
Home (`#/` and unknown routes) is now a full-screen 3D lobby, built from the lobby prompt and its reference image
as real three.js scenery, not a background picture.

| Feature | Status |
|---|---|
| Thin icon-only menu rail on the left: Settings, Chapters, Characters (no other items) | ✅ |
| Chrono Sanctum scene: central platform, Chrono Engine (dial, armillary rings, gears), floating islands with waterfalls, columns, arches, banners, blossom trees, particles; mirror floor + bloom on High | ✅ |
| Real Meshy 3D models: chosen character in the centre, the other eight on surrounding platforms; characters not in the party shown as translucent echoes | ✅ |
| Characters made bigger (centre ×1.5, others ×1.3) at the user's request | ✅ |
| Drag to turn the centre character, pinch/wheel/± to zoom, tap a character or name for its panel | ✅ |
| Character panel: Overview, Skills, Story, Voice Lines, Animations (plays the model's own clips), "Stand in the centre", Full profile | ✅ |
| TIMEFOLD wordmark logo (ElevenLabs) top-left; "THE WORLD THAT CHANGES" | ✅ |
| World Map tile in the top-left corner (opens the full map) | ✅ |
| Rubies badge: "Undiscovered · Level 12" until Level 12 | ✅ |
| Play Game: continues the game's checkpoint, else the next unlocked level, else Level 1; never a locked or unbuilt level | ✅ |
| Chapters card, Play buttons on the map's level panel and Chapters page level chips | ✅ |
| Settings: Audio, Graphics, Display (character style), Controls, Language (English only), Accessibility — written into the game's own save | ✅ |
| Text-free 1:1 app icon (ElevenLabs) as favicon, apple-touch-icon and web manifest | ✅ |
| Phones: name strip, stacked Play / Chapters, bottom-sheet panel; landscape phones: compact bar | ✅ |
| Browser full screen: button left of the sound button on every screen, and Settings › Display › Full screen (On/Off); hidden where the browser does not allow it | ✅ |

### How the website and the game connect
- `npm run game:sync` copies `../TIMEFOLD_MULTIPLATFORM/dist` into `public/game/` (not committed), so the
  game is served at `game/index.html` on the same origin.
- The website reads the game's IndexedDB save (`timefold` / `saves` / `slot1`) for completed levels,
  party and checkpoint, and writes only its settings.
- Play Game stores `{level, mode}` in `sessionStorage['timefold:autostart']` and opens
  `game/index.html?level=N`; the game starts that level straight away.

### Game: landscape only (2026-12-18, user request)
In the game, a portrait screen is covered by a full-screen "Turn your device sideways" panel that takes every
touch, and play pauses; turning back to landscape shows the Pause menu with Resume. The website itself
(lobby, map, characters) still works in portrait.

## Known issues / limits
- The lobby's choice of centre character is display only; the game picks its own starting character.
- The talk animation is a body and hand gesture; there is no lip sync. Aaron, Aerin, Kael and Nyra have no recorded voice.
- Ability animations do not exist yet; the Animations tab plays the model's idle/walk/run/jump/talk clips.
- The prompt said Levels 1–4 are built; the game actually has Levels 1–8, so 1–8 are playable.
- Rubies and Ruby purchases are not implemented (locked until Level 12; no real-money purchases).
- Progress lives in this browser only and does not sync between devices. There is no account system.
- The game is served from the same site only after `npm run game:sync`; without it Play Game says the game build is missing.
- Full screen ends when Play Game opens the game (a new page); the game has its own full-screen button. Browsers require a click to enter full screen, so it is never turned on automatically. iPhone Safari has no page full screen, and an embedded view (such as the Claude artifact) may not allow it; there the button is hidden and Settings says it is unavailable.
- The app icon is used by the website only; it is not set as the game's Android launcher icon.
- The map is a single 1280×720 image; at maximum zoom it softens.
- Tested only in Chromium (desktop + Pixel 7 emulation, software WebGL); no real phones.
