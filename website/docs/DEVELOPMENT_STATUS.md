# Development status

| Milestone | Scope | Status |
|---|---|---|
| 1 | Foundation, navigation, map, 8 regions, 50 nodes, selection, panels | ✅ Done (this build) |
| 2 | Player progress, completed/current/locked, persistence (IndexedDB) | ✅ Read from the game's own save |
| 3 | Character directory → replaced by the Characters section (see below) | Superseded |
| 4 | Editing, export/import, mobile polish | Not started |
| 5 | Connect to the game | ✅ Play Game / Play Level open the game at the chosen level |

## New lobby, Rubies, Levels 12–13 (2026-12-24)
✅ **Lobby**: the hero stands before the Fold Gate, the ruined Present on the left, the living Past on the right (user request, Nano Banana Pro picture).
Menu in a column on the left, next goal bottom left, party, next level and Play bottom right; stars, Time Shards and Rubies beside the profile.
✅ **Rubies**: read from the game's save, spent on the Characters page after a clear question. One database transaction checks and pays, so quick taps pay once.
✅ Levels 12 and 13 on the map, chapters and missions (13 levels, five rows on phones, room for 15).
- Known limit: if the game is open in a second tab while Rubies are spent here, that tab's next save writes the old amount back. The Android app has one window, so it cannot happen there.

## Levels 9–11 and the Missions page (2026-12-24)
✅ The Abandoned City is playable from the map, chapters and missions. ✅ Missions shows 11 levels in three columns without scrolling;
the whole card can be tapped.

## Every page on one screen (2026-12-23, user request)
✅ Held sideways and on computers, the map, chapters, characters, missions, profile and settings pages are exactly as tall as the screen: no page scrolling (checked at 800×360, 667×375, 1366×768 and 1920×1080). Upright phones keep stacked, scrolling pages.
- A slim bar holds the logo, page name, map button, full screen, sound and a close button. `src/styles/fit.css` has all the rules.
- On phones Settings has tabs, and a level's facts are split into Mission and Details.
- A character's full story scrolls inside its own panel. The far-out phone map hides levels that are not built; zoom in or tap a region to see them.

## Heroes that act and speak (2026-12-24, user request)
✅ The Characters page is laid out like a hero-shooter's: nine portraits on the left, the hero in the open scene, name, skills and story on the right, one button below. No tabs, voice buttons or view buttons.
- Tapping the hero, there or in the lobby, plays their next line (short, voiced, all nine heroes).
- Each hero has their own standing pose and a signature move that shows their power, with effects: Vexa's darkness, Orion's lightning, Solaris's rays, Aerin's vines, Kael's stopped clock and so on (`src/characters/PowerFx.ts`). Left alone in the lobby, the hero shows it now and then.
- "Show in lobby" puts a hero the player owns into the lobby.
- With reduced motion the moves play without effects.

## Missions page (2026-12-23)
✅ `#/missions`, first in the lobby menu: rank, stars and best time per level, and a button to play each open level from its start.
The profile shows rank and stars; Settings can turn Past Self off. All read from the game's save. The game side is in
`game/docs/GAMEPLAY_SYSTEMS.md`.

## Milestone 1 — delivered
Interactive painted map with drag/pinch/wheel/buttons, region focus, info panels, back navigation,
responsive layout down to phones, honest Coming Soon pages, Chapters page, Settings (sound),
ElevenLabs art and sound, code animations respecting reduced motion, tests and docs.

## Characters section (brief v2.0) — 7 milestones
| # | Scope | Status |
|---|---|---|
| 1 | Characters page, nine records, roster/filters, showcase, tabs, recruitment box | ✅ Done |
| 2 | Reusable 3D viewer (GLB) + Meshy doc | ✅ Done — three.js viewer, drag to rotate, Full body / Close-up / Turntable, portrait fallback. Since 2026-12-24: tap to speak, no view buttons |
| 3 | Meshy models for Solaris, Vexa, Orion, Lyra, Darius | ✅ Done — replaced on 2026-12-23 together with the original four: idle, walk, run, jump, talk (327 Meshy credits for all nine) |
| 4 | Dialogue scripts + ElevenLabs voice guide | ✅ Done — short lines for all nine (rewritten 2026-12-24) |
| 5 | Voice audio | ✅ Done for all nine (51 clips, 1,149 ElevenLabs credits) |
| 6 | Ruby wallet, recruitment, ownership, saving | Ownership from the game save ✅; Ruby wallet not started |
| 7 | Animations, polish, mobile, testing | Not started |

## In the Android app (2026-12-23)
The Android app (`game/android`) opens on this lobby. `npm run build:app` copies the game build in and builds the site.
Inside the app the full-screen controls are hidden, Back closes a panel or returns to the lobby, and controls keep clear
of the camera cut-out. The corner logo is the TIMEFOLD badge (`public/ui/timefold-emblem.webp`, made by
`game/scripts/make-logo.py`). Phones up to 760 px wide held sideways now
get the sideways lobby layout instead of the upright one.

## Lobby, title screen and profile (2026-12-23, user request with a Free Fire video)
The user found the lobby crowded and the opening screen plain. Layout ideas come from the video; the art and names are TIMEFOLD's own.

- **Title screen** (`#boot` in `index.html`, `services/boot/bootScreen.ts`): the key art fills the screen while the lobby loads.
  The thin gold bar follows real steps: script, save, scene, then the bytes of the character's model. Then **Tap to begin**: a tap or key opens the lobby.
  It appears once per visit; returning from a level goes straight to the lobby.
  - **Title animation:** when the lobby is ready a 3.6 s entrance plays: Aaron flies in to the lens, breaks the Time Stone with a fist, and a ball of
    light bursts into the key art. A second clip then loops there with "Tap to begin", Aaron and the stones floating. A tap at any time opens the lobby.
    Its sound (fly-in, punch, burst, music hit) starts with it unless sound was switched off; browsers may keep it silent before the first tap, the Android app may not. If they cannot play, or reduced motion is on, the key art shows instead (its layers drift unless motion is reduced).
  - It never traps the player: after 20 s without progress the lobby opens anyway, and missing scripts give a message with Try again.
  - There is no account and no log-in.
- **Lobby** (`LobbyPage.tsx`, `lobby/LobbyStage.ts`): one character in full view on a painted plaza. Player card top left, small system buttons top right,
  World Map / Chapters / Characters on the left, the next level and Play bottom right. Only the chosen character is shown; party members who have joined get small buttons on the right, and a member's
  model is downloaded when they are chosen. The painted plaza is an explorers' camp: sky-ship, crates, tent, map table, orrery, banners, lanterns.
  Removed: icon rail, map tile, name labels, ruby badge, zoom buttons, big name plate and the 3D scenery. Characters not yet met are on the Characters page.
- **Profile** (`#/profile`, opened from the player card): name (14 characters at most) and picture, kept on this device; levels, chapters, party,
  Time Shards, discoveries and the game's six badges, all read from the real save. Rubies say "From Level 12".
- Other pages keep the rail and header, with the same painted icons.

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
- The talk animation is a body and hand gesture; there is no lip sync. Fingers, hair and cloth do not move on their own.
- The five new heroes are not playable yet: their moves are shown in the lobby and on the Characters page only.
- The prompt said Levels 1–4 are built; the game has Levels 1–13 by now, so 1–13 are playable.
- Rubies and Ruby purchases are not implemented (locked until Level 12; no real-money purchases).
- Progress lives in this browser only and does not sync between devices. There is no account system.
- The game is served from the same site only after `npm run game:sync`; without it Play Game says the game build is missing.
- Full screen ends when Play Game opens the game (a new page); the game has its own full-screen button. Browsers require a click to enter full screen, so it is never turned on automatically. iPhone Safari has no page full screen, and an embedded view (such as the Claude artifact) may not allow it; there the button is hidden and Settings says it is unavailable.
- The app icon is used by the website only; it is not set as the game's Android launcher icon.
- The map is a single 1280×720 image; at maximum zoom it softens.
- Tested only in Chromium (desktop + Pixel 7 emulation, software WebGL); no real phones.
