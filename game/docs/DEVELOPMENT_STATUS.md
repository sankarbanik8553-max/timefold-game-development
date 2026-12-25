# Development Status

## Side view, three paths, Levels 14-19 (2026-12-25, user requests)
✅ **The side view is back** as the main game. Three paths run into the picture (back, middle, front); stick or keys up and down step between them.
✅ **A true jump** (gravity, push-off, landing, body movement) and nothing left floating: trees and slabs stand on something.
✅ **Levels 14-19** (Echo Caverns), each with an idea of its own: 14 light and false floors, 15 hide and seek, 16 rooms that repeat,
   17 riding great wheels, 18 time that turns by itself on a beat, 19 all of them once more. 
✅ Every obstacle of these levels is crossed by a simulated player with real physics (`tests/crystalCathedral`, `lostSettlement`, `deepCaverns`, `guardianOfTheCaverns`).
✅ **Fixed**: enemies that recover close to the player now stay on the player's path, so blows can reach them.
- The free-camera versions are kept on the branches `open-world-version`, `side-view-version` (before the paths) and `wide-road-version`.
✅ **The real Echo Guardian** stands in Level 19 with four stronger phases and a new attack: walls of sound on two of the three paths.
   Level 13 has an echo of it (two phases) and only the memory of a spear. Saves hold finished levels, no spears, so old ones stay valid.
✅ **Hints on small phones** stand beside the hero's name and cover no panel.
✅ **Levels 20-21** (Temporal Peaks): snow that breaks underfoot and mends, and an avalanche stopped in time that wakes. 21 of 50 levels are built.
✅ **The snow land** has a real mountainside, scanned cliffs, fir trees, deep snow beds, icicles, footprints that fill up again and snow kicked up by running feet.
- Not done: Levels 22-25. Not tested on a real phone;
  no person has judged the difficulty.

## The open test place and the new picture (2026-12-24, waiting for the owner's review)
✅ **Open test place** (`?level=open`): free movement and camera, fold the land, three goals, sky flying, a live portal to the Underfold.
   Own save; not part of any level. Design: branch `open-world-version`. Suite: `npm run smoke:open`.
✅ **Picture, everywhere** (user request): micro detail on every scanned surface (`environments/microDetail.ts`), sun rays, sharper picture and
   deeper contrast (`effects/PostFX.ts`), leaves that let light through, finer shadows. No new files and no credits.
✅ **Softer glow** (user request: "too much bright"): `effects/softGlow.ts`, weaker bloom and glow lights.
✅ **Characters** (user request), all nine, game and lobby: creases, eye sockets and nose shaded, soft skin with pores, lips and hair that shine,
   woven cloth, an edge of sunlight (`characters/characterDepth.ts`; the website has the same file, keep both alike).
✅ **Fixed: heroes did not hold their weapon.** The models have no finger bones, so the hand stayed open and the weapon hung at the wrist.
   `characters/handGrip.ts` measures each hand and closes it round the handle.
- Not tested on a real phone. Flying and folding poses are made in code. Levels 1–13 keep their side view until they are rebuilt, one chapter at a time.

## Prototype: movement and the second dimension (2026-12-24, waiting for the owner's review)
✅ A separate test room (`?level=fold`): Three Paths, Sky Moves, The Fold and the Underfold working together. Design: branch `open-world-version`.
- Not part of any level. Levels 14 and later are not started. Not tested on a real phone.

## Milestone 8: Echo Caverns, the Echo Guardian, Rubies, the journey map (2026-12-24)
✅ **Chapter 5, Levels 12–13**: steps that belong to an age, false walls, a cave that answers backwards. 13 of 20 levels are built.
✅ **The Echo Guardian**, the second boss, in four phases (ENEMY_BIBLE).
✅ **Rubies**: five to find (three in Level 12, two in Level 13), counted once each, spent on the lobby's Characters page.
✅ **The journey map** (user request): after a level the hero walks the world map to the next one; into a new chapter the mist opens and its picture
   unfolds. 4 to 7 seconds, a tap skips it, reduced motion goes straight to the end (`progression/journey.ts`, `ui/JourneyMap.ts`).
- Characters recruited with Rubies stand and speak in the lobby. **They cannot be played in levels yet**, and the lobby says so before anyone pays.
- Missing: an own model, recorded sounds and music for the Echo Guardian. Not tested on a real phone; no person has judged the difficulty.

## Milestone 7: smooth play, realistic scenery, balance (2026-12-24, user requests)
✅ **Lag**: seven causes found and fixed, weak phones start in a light picture and earn a richer one. See PERFORMANCE.md.
✅ **Scattering while running**: enemies, platforms and bolts moved in steps while the camera moved smoothly; walk and run animations did
   not add up to one whole pose; the hero blinked when hurt; shadows crawled; colours were split at the edges. All five fixed (`utils/drawn.ts`, `characters/clipBlend.ts`).
✅ **Realistic scenery**: scanned stone, earth, bark, rocks, logs, ferns, trees and lamps (Poly Haven, CC0) in all four regions, 6.2 MB.
✅ **Balance**: every fight measured with a simulated player, and kept in range by `tests/balance.test.ts`.
- Not done: no real phone, no person has judged the difficulty. Missing assets are the same as in Milestone 6.

## Enemy, Combat & Boss system: Milestone 6, Chapter 4 (2026-12-24)
✅ **Abandoned City, Levels 9–11**: generators that belong to an age, tram, foundry and works; Nyra joins in Level 10. 11 of 20 levels are built.
✅ **Rift Hound** (Level 9), **Memory Phantom** (Level 10) and the first boss, **the Warden** (end of Level 11, four phases).
✅ 11, 12 and 13 enemies in Levels 9, 10 and 11, on longer roads than any before.
✅ Fixed an older fault: fights meant for one enemy at a time could start with two (also in Level 8).
✅ The result card after a level has two columns and shows everything without scrolling (it was cut off at every screen size).
- **Not built: elite enemies.** The owner chose to wait until Levels 16 and later exist; four are planned and cannot spawn.
- Missing assets: recorded sounds for the new enemies, the bell and the Warden (synthesised for now), a voice for Nyra's meeting, own music for the boss
  (it uses the battle track), skeletons (all enemies are moved in code).
- Not done: a person has not judged the difficulty, nobody has listened to the new sounds, no real phone.

## New character models, posture and running (2026-12-23, user request)
✅ All nine heroes made again from realistic reference pictures with normal expressions; portraits cut from the same pictures.
✅ The face is one piece with the head (checked for every model by `website/tests/models.test.ts`), and every movement keeps the head level.
✅ New run (long stride, driving arms, lean into the start, feet in step with the ground) and a new jump.
- Still true: mouths do not move when a character speaks; hair and cloth are part of the body and do not swing; Solaris, Vexa, Orion, Lyra and Darius are in the lobby only.

## Enemies hold the road, longer levels (2026-12-23, user request)
✅ From Level 3 on, a wall of light seals the way until the enemies in front of it are beaten, and enemies stand in the player's way.
✅ Number of enemies: 5 in Levels 3 and 4, then 7, 8, 9 and 10. They chase and attack faster, and grow stronger with every level.
✅ Every level has a long road before its goal: 81 m more in Level 1 up to 165 m more in Level 8, about doubling each level.
- Not lost: puzzles, finds, stars, finished levels, characters. Dropped: best times and Past Self runs, because the levels are longer now.
- Not done: a person has not judged the difficulty; it was tuned with a simulated player.

## Adventure and battle music, new logo (2026-12-23, user request)
✅ Levels play a rhythmic adventure track; when a fight begins it fades into a battle track and back about a second after the last enemy falls. If the battle file is missing, the adventure music simply plays on.
✅ New logo: a realistic Aaron with TIMEFOLD in heavy white letters and a broken clock for the O. It is the app icon, splash, browser and store icon and the lobby badge; the title, loading and menu screens show the lettering alone because Aaron is already on them.
- The tracks were chosen by measuring them; nobody has listened to them here.

## New music (2026-12-23, user request)
✅ The lobby has its own calm music (the levels had one too until the adventure and battle tracks above), generated with ElevenLabs for this project. The old, heavier theme is gone.
- The lobby's music starts after the title screen and is on by default; Settings has the switch and the volume.
- Epidemic Sound was not used: its usual licence does not cover putting a track inside a game that others download.
- Not done: nobody has listened to it here. It was chosen by measuring loudness and bass.

## Enemy, Combat & Boss system: Milestone 5 (2026-12-23)
✅ Four weapons with their own look, swing and effect; three combat skills per character, learned one at a time; seven upgrades.
- Two new buttons at most (spark and shield); the third skill is a held strike. They appear only once learned.
- Details in `COMBAT_SYSTEM.md`. Nyra's skills are built and tested in code but cannot be reached until Level 10 exists.
- Not done: recorded combat sounds (synthesised for now), moving limbs for the monsters, a test on a real phone.

## Past Self, stars and ranks (2026-12-23, user request: "more features… something unique")
✅ **Past Self** (the unique one): the best run of every level is remembered on the device. Playing the level again from its start,
that run appears as a glowing echo of the player to race. One line in the objective panel says who is ahead. It cannot be touched and
blocks nothing. It can be turned off in Settings (game and lobby).
✅ **Three stars per level**: Explorer (find everything), Unbroken (finish from the start without being pulled back), Outrun yourself.
✅ **Ranks** from the stars of all levels: Wanderer, Trailfinder, Timekeeper, Echo Knight, Chronarch.
✅ **Results screen**: stars, best time, and a button to race the run just made. The lobby has a **Missions** page.
- Stars buy nothing and unlock nothing: no currency, no farming, no paid rolls.
- The echo passes in front of nothing, but it can walk through a door that is still closed in the current run.
- Not done: sharing a run with a friend (needs a server), a test on a real phone.

## New title and loading screen (2026-12-23, user request with a Free Fire video)
✅ The game's loading screen shows the new key art over the whole screen: the logo in the corner, one tip, one thin gold bar with
what is loading and how far. The frame, hourglass, arrows, dots and portal are gone. Tapping the tip shows the next one.
- It is the same picture as the lobby's opening screen, so going from the lobby into a level looks like one screen.
- Progress, order and error handling are unchanged (see "Cinematic loading screen" below); Reload is now called Try again.
- The lobby, title screen and profile are described in `website/docs/DEVELOPMENT_STATUS.md`.
- Not done: a generated video behind the title. The cheapest one priced was 727 ElevenLabs credits and 356 were left.

## Enemy, Combat & Boss system: Milestone 4 (2026-12-23)
✅ The first two **advanced enemies**, the **Crystal Stalker** and the **Chronari Drone**, in a new loading hall at the end of Level 8.
- New behaviours: a crystal shell that turns strikes aside, and a ranged attack with an aim that locks before it fires.
- A **control post** switches the drone off. Any character can use it, because Nyra has not joined yet.
- Both fights are optional and give no reward. Level 8's puzzles are unchanged; its goal moved from x 108.5 to x 142.
- Rift Hound and Memory Phantom came with Milestone 6.
- Not done: moving legs for the monsters, recorded sounds (synthesised for now), difficulty tuning by a person, a test on a real phone.

## Chapter 3, Crystal Canyons, and sculpted monsters (2026-12-23, user requests)
✅ **Levels 7 and 8** are playable: *The Prism Road* and *The Stillpoint*, with a new puzzle idea (light beams), a new
environment with Present and Past paintings, and the chapter ending. Aaron can finish both alone. Details in `LEVEL_DESIGN.md`.
- Level 7 has one optional fight with all three basic enemies. Level 8 had none until Enemy Milestone 4 (above).
- The website lists Levels 7 and 8 and can start them.

✅ **Sculpted monsters** (Meshy): Shadowling, Thorn Crawler, Echo Wisp and the Stillwater Guardian. Attack warnings are unchanged.
- Fixed: the limit of enemies out at once was declared per fight but not enforced.
- Not done: moving arms and legs for the monsters, a Time Spear model, recorded combat sounds, music for the canyons, and a test on a real phone.

## Phones and desktop computers (2026-12-23, user request)
✅ One build suits both:
- **Size**: the interface keeps its size on phones and grows with the window on tablets and monitors (`src/ui/device.ts`). The lobby and its pages do the same (`website/src/services/display/scale.ts`).
- **Controls**: with Touch Controls on Auto, the on-screen buttons appear when a finger is used and go away when a key is pressed. Hints then say "tap" or name the key.
- **Panels**: Close, Back and Done stay in view while a long panel scrolls. Phone menu buttons are larger.
- **Checked** at 667×375, 863×360, 1180×820, 1366×768, 1920×1080 and 3440×1440 by `npm run smoke:screens`.
- Not done: a test on a real phone.

## Enemy, Combat & Boss system: Milestone 3 (2026-12-23)
✅ The first guardian, the **Stillwater Guardian**, and the **Time Spear** as Level 6's ending.
- Three phases, taught one idea at a time; see `ENEMY_BIBLE.md` and `ENCOUNTER_DESIGN.md`.
- Levels 1–5 and all puzzles are unchanged, and older saves still load.
- Not done: sculpted models and recorded sounds (see `ASSET_MANIFEST.md`), difficulty tuning by a person.

## Android app and permanent logo (2026-12-23, user request)
✅ The game builds as an Android app with Capacitor 8 (`android/`, app id `com.timefold.game`, Android 7.0+).
Build it with `npm run android:apk`; see `PUBLISHING_GUIDE.md`.
- Landscape only, full screen under the camera cut-out, screen stays on during play.
- The phone's Back button closes the open panel, else pauses or resumes; on the main menu it goes to the lobby, and in the lobby it leaves the app.
- **The lobby is the first screen** (`website/`, the Chrono Sanctum): Play Game opens the game on the same save, and
  the game's menu has Back to Lobby. The app packages `website/dist`, which holds the game build in `game/`.
- Sound stops while the app (or the browser tab) is hidden, and returns with it.
- **One logo everywhere** (owner's choice, 2026-12-23): the forest emblem made with ForgeGUI from the owner's image is
  the app icon, splash screen, browser and website icons, and the logo in the lobby, loading screen and menu. On phones the menu logo stands beside the buttons.
- Not done: a release-signed build for Google Play, and any test on a real phone.

## Clear-view HUD (2026-12-23, user request with a Free Fire reference screenshot)
✅ During play nothing solid covers the game any more:
- The character, era, echo, objective, vitality and encounter panels, and the interact prompt, are frosted glass:
  - a 28 % tint;
  - a 10 px backdrop blur;
  - a thin white border.
- Touch buttons are translucent glass rings with bright icons.
- Story cards and hints no longer appear as framed cards at the top centre. They are one slim glass strip at the bottom centre:
  - it closes by itself;
  - there is no "tap to close" line;
  - on phones it shows 2 lines and the small heading is hidden.
- Menus, pause, character select and level-complete keep their solid painted frames, because the player opens them on purpose.
- This is CSS only, in the "Clear-view HUD" block at the end of `src/ui/styles.css`.

## Enemy, Combat & Boss system: Milestone 2 (2026-12-23)
✅ Two new basic enemies and three optional encounters, in Levels 4–6 (user decision: Level 7 is not built yet).
- **Thorn Crawler** (L4): guards its spot, slow, bursts on both sides, wind-up cannot be interrupted, long recovery.
- **Echo Wisp** (L5): floats, fades out and reappears around the player; Echo Sight reveals it and lets it be struck.
- **Encounters**: L4 *Thorns at the Forest's Edge*, L5 *Echoes over the Flood*, L6 *Guardians of the Stillwater*
  (one of each). None is required, and none gives Rubies. Each has its own start hint.
- `EnemyView.ts` now has a shared base view and one procedural view per enemy.
- Not done: enemy models, recorded sounds, Level 7 enemies (needs the level), guardians and the Time Spear
  (Milestone 3), testing on a real Android phone.

## Enemy, Combat & Boss system: Milestone 1 (2026-12-23)
✅ The combat foundation, the Shadowling enemy, and one playable encounter in **Level 3, Thornwood**
("Shadows in the Root Yard", behind the root door). See `ENEMY_BIBLE.md`, `COMBAT_SYSTEM.md` and `ENCOUNTER_DESIGN.md`.
- New modules:
  - `src/enemies/`: Config, Registry, StateMachine (9 states), Health, AI, Spawner, Manager, Combat, View.
  - `src/combat/`: CombatManager, WeaponManager, AttackSystem, DamageSystem, AbilityCombat, EncounterManager, BossManager.
  - `src/effects/CombatEffects.ts`, `src/ui/CombatHUD.ts`, `src/levels/data/encounters.ts`.
- Changes to existing code (additive only):
  - an `attack` action: F/J, gamepad B, and a touch blade button;
  - combat synth sounds in `AudioSystem`;
  - combat CSS;
  - `Game.ts` hooks (startCombat, handleCombat, renderCombat; respawn and waystone heal vitality).
- Levels 1–2 have no enemies and no combat interface. Level 3 has the first enemy.
- Fairness: 1.2 s spawn warning ≥ 6 m away; a 0.65 s telegraph with a reach strip; one attacker at a time;
  pooled enemies with a cap of 4; enemies have no colliders; the encounter is optional and is abandoned
  when the player walks 8 m past it.
- Defeat returns the player to the waystone with full vitality and nothing lost.
- Time Shift makes Shadowlings dormant in the Past. Kael's field slows them.
- The cleared flag is saved as `storyFlags["encounter:l3-root-yard"]`. The save schema is unchanged.
- Not done:
  - Thorn Crawler and Echo Wisp (added in Milestone 2, above);
  - character specials (listed, not built);
  - bosses (data only);
  - weapon models and attack animations;
  - recorded combat sounds;
  - Rubies (none before Level 12 by rule).


## Cinematic loading screen (2026-12-18, user request with a loading-screen reference image)
*The look described here was replaced on 2026-12-23 (top of this file). How it loads is still as described.*

✅ The plain "Loading…" bar is replaced by a cinematic 16:9 loading screen, built as a working interface:
- **Art** — a text-free painting (Aaron from behind: teal jacket, red scarf, cyan Time Core; floating islands,
  ruins, waterfalls; the Chrono Engine portal on the right), generated with ElevenLabs `gpt-image-2` from a written
  description of the reference (the reference file itself could not be handed to the generator from here).
  1280 px WebP (133 KB) for desktop and 854 px (64 KB) for phones, picked by a media query. Live layers over it:
  slow camera drift, a breathing glow on the portal, drifting mist, rising cyan/gold motes, a gold frame with
  corner ornaments (all off with reduced motion).
- **Logo + subtitle** — the TIMEFOLD wordmark image (the same file as the website) with "THE WORLD THAT CHANGES"
  as real text.
- **Tips** — five gameplay tips in a dark glass panel, keyboard or touch wording by device; they change every
  7 s with a fade, pause while pointed at or focused, and the ‹ › arrows and the five dots really switch them.
  Ruby crystals do not exist in the game yet, so that tip says "Coming soon" instead of promising them.
- **Progress** — a glowing cyan bar, percentage, label and an animated hourglass. The percentage is the share of
  real work finished (`src/core/LoadProgress.ts`): files weighted by their byte size (sizes read from `public/` at
  build time by `vite.config.ts`, then the server's Content-Length), with byte-by-byte progress from the response
  stream (`src/core/preload.ts`), plus the six setup steps of `Game.init` and a final "prepare" step. Everything
  is registered before anything runs, so the total never changes; the bar eases toward the real value but never
  passes it, and shows 100% only when all of it is done.
- **What is loaded** — only the next scene: the level's two backdrop paintings, Aaron's sculpted model (with its
  animations, in the same file; skipped in Classic style) and the 22 sounds + music + ambience. The downloaded
  bytes are handed to their owners (GLTF parser, backdrop textures, audio decoder) instead of being fetched twice.
  Companions' models still load when they are first shown.
- **Order** — screen in the HTML (on screen before any script) → save, physics, renderer → level environment →
  player → controls/interface, with the downloads running alongside → backdrops decoded and the model parsed →
  first frame drawn under the screen → fade out to the title menu, or straight into the level the website or
  another page asked for (existing autostart).
- **Errors** — a file that fails or stalls for 20 s is skipped, counted as finished and reported under the bar
  ("1 optional file could not be loaded — the game uses its built-in fallback"); the fallbacks (box model, synth
  sound, unpainted sky) already existed. A setup error or a missing game script (30 s watchdog in the HTML)
  shows a message with a working Reload button instead of an endless bar.
- **No menu** on the screen: no World Map, Characters, Chapters, Skills, Abilities, Story or Settings; the only
  buttons are the tip arrows and dots.
- **Level changes** — levels are still separate page loads (existing architecture, unchanged). The screen now
  covers the game the moment a level change is chosen ("Opening Level 3…", no percentage — the browser gives
  none), and the next page opens on the same screen; files already downloaded come from the browser cache.

Tests (all run here): unit **217/217** (12 new in `tests/loading.test.ts`) · new `npm run smoke:loading`
**25/25** (desktop 1600×900 and Pixel 7 landscape, software WebGL; holds the music file back to inspect the
screen mid-load, checks the percentage never goes backwards or ahead of the real value, tips by arrow, dot and
timer, a 404 on the ambience is skipped and reported, autostarted level plays, level change shows the screen,
blocked game script → Reload) · smoke 42/42 · touch 27/27 · sculpted 12/12 · trials 27/27 · campaign 27/27.
Screenshots: `docs/screenshots/20-loading-desktop.png`, `21-loading-phone.png`. Not tested on a real phone.

## Landscape only (2026-12-18, user request: "Make the game only playable in landscape")
✅ In portrait a full-screen "Turn your device sideways" panel covers the game and takes every touch; play
pauses when the screen turns upright (or a level starts upright) and the Pause menu waits for Resume once it is
sideways again. Fullscreen still asks the browser to lock landscape. Tests: unit 205/205 · smoke 42/42 ·
touch 27/27 (4 new portrait checks; emulated, no real device). The Android app (added
2026-12-23) locks landscape natively.

_Last updated: 2026-12-17 — Milestone 4: Chapter 1 (The Ancient Forest, Levels 1–4) playable from New Game to the chapter ending._

## Milestone 1 (Section 27 First Execution Task)
| Task | Status |
|---|---|
| Inspect workspace | ✅ (empty project dir; Roblox project untouched — not in this workspace) |
| Study image → VISUAL_REFERENCE_GUIDE.md | ✅ |
| Project structure | ✅ |
| Three.js + Vite configured | ✅ |
| First Ancient Forest environment | ✅ |
| Aaron movement, side-view camera, mobile controls | ✅ |
| Time Shift prototype + one test puzzle | ✅ Forest Gate (3 shifts) |
| Run all tests, update status | ✅ 38/38 unit; E2E 19/19 at low |

## Realism pass (user request: "more ultra realistic")
✅ Procedural PBR textures · world-space UVs · image-based lighting (per era) · soft shadows · GTAO ·
HDR bloom · cinematic grade · procedural sky with sun/clouds · smooth organic canopies & root-flared
trunks · instanced fern fronds · wind-animated grass · ravine depth · Aaron PBR cloth/skin/leather ·
adaptive quality step-down.
Honest limit: geometry and characters are still procedural; photoreal faces/hair/foliage need
authored or licensed assets.

## Icons / portraits / touch fix (user report, 2026-12-17)
✅ On-screen touch controls now reach gameplay (they were never connected) · SVG icons replace Unicode
glyphs that Android fonts lack · painted SVG portraits for all four characters (HUD + character select)
· tap latch for touch and keyboard · fixed Aaron getting stuck on the bridge-stub corner.
Tests: 40/40 unit · smoke 20/20 · touch E2E 14/14 (emulated, not a real device).

## Milestone 2 — Time Core (spec §23)
| Deliverable | Status |
|---|---|
| Time Shift | ✅ (Milestone 1, unchanged) |
| Past and Present states | ✅ blocks, decor, glyph stones and collectibles can be era-specific |
| Echo Sight (§9.2) | ✅ timed reveal (8 s, 2.5 s recharge), Q / ✦ / Y, awakened at the Chronari mural |
| — hidden objects / memory fragments | ✅ 3 echo-only memory fragments |
| — ancient symbols / puzzle clues | ✅ glyphs with order marks (•, ••, •••) above the stones |
| — previous events | ✅ the priestess's echo replays the stone order |
| — invisible pathways | ✅ 3 hidden steps, solid only while Echo Sight is on (never inside Aaron) |
| — clear visual feedback | ✅ world desaturates to violet (PostFX), DOM vignette/scan lines/pulse (all presets), HUD meter, touch button state, SFX |
| Temporal objects | ✅ past-only giant tree, present-only fallen log, era-bound moon stone (intact/cracked) |
| Visual effects | ✅ (above) plus door opening, stone lighting / wrong-order flash, pickup animations |
| First complete puzzle | ✅ **Echo Gate**: mural → Echo Sight → Time Shift past the tree → Star → Sun → (Past) Moon → door |
| Interactables (E), lore card, collectibles + HUD counter, save/continue of puzzle state | ✅ |
| Time Resonance (§9.3), Temporal Rewind (§9.4) | ⏳ not started (late-game / optional per spec) |

Tests: 63/63 unit · smoke 36/36 (low) · touch E2E 18/18 (emulated, not a real device).

## Milestone 3 — Character System (spec §23)
| Deliverable | Status |
|---|---|
| Four characters | ✅ Aaron, Aerin, Kael, Nyra — procedural PBR models (`characters/CharacterModel.ts`), portraits, HUD identity colours |
| Unique abilities | ✅ Aaron: Time Shift + Echo Sight · Aerin: grow vine seeds into bridges/steps · Kael: temporal field (6 s, 9 m) holds unstable stones solid and slows lifts to 25 % · Nyra: repair generators that open mechanical gates |
| Recruitment | ✅ rules (`CharacterRoster.recruit` / `recruitmentProblem`): Aerin L3, Kael L6, Nyra L10; recruit NPCs with lore cards; saved in `unlockedCharacters` |
| Character selection | ✅ overlay (C / 👥 / LB): four cards, locked ones show "Joins in Level N", keys 1–4, click/tap |
| Character switching | ✅ model, HUD, ability button and touch button swap; switch SFX + burst; Time Shift is Aaron-only (clear message) |
| Checkpoint rules (§8) | ✅ only at an activated waystone · max 3 switches per level · returning to Aaron is free and always allowed · progress kept · locked characters shown |
| Aaron always has a solution | ✅ every companion-gated obstacle in the Trials has an Aaron route (Past bridge, rift in the Past, lift ride, Echo steps over the gate) — proven by a continuous headless Aaron-only run |

**Waystone Trials** (`?level=trials`, or "Waystone Trials" on the main menu) is a clearly labelled
**preview**: companions are lent for the session only, nothing is saved and the Chapter 1 save is not
touched. Real recruitment beats belong to campaign Levels 3 / 6 / 10 (Milestone 4+). The Forest Gate
level stays Aaron-only.

Tests: 94/94 unit (incl. 8 roster + 24 Trials) · Forest Gate smoke 36/36 · touch E2E 18/18 · Trials E2E 27/27
(all headless SwiftShader at ~10 fps, emulated input — not a real device).

## ForgeGUI visual pass (user request, 2026-12-17)
✅ Painted far backdrop per era (misty ruined forest / golden-age Chronari colonnades with glowing runes),
generated with ForgeGUI, crossfading with Time Shift, slow parallax, mist band where the ground meets it.
The fogged 3D mid/far tree rings and the 46 m-deep boundary walls (flat grey slabs in front of it) were
removed / shortened. Touch: the interact button and prompt use the hand icon instead of "E".
**Not possible on the current ForgeGUI plan:** 3D models, sound effects and music all returned
`paid_generation_required` (plan upgrade at forgegui.com/plans); nothing was generated or charged for them.
Tests: 94/94 unit · smoke 36/36 · touch 20/20 · Trials 27/27.

## ElevenLabs audio pass (user request, 2026-12-17)
✅ All 22 sound effects, a looping misty-forest ambience and one 60 s instrumental exploration theme,
generated with ElevenLabs (4,051 credits) and wired into `AudioSystem`. Files load after the first tap;
until a file has decoded (or if it fails) the old synth version plays, so the game is never silent.
Music and ambience loop with overlapping crossfades (no gap from MP3 padding). The same theme plays in
both eras; in the Past it goes through a warm filter (low-pass ≈2.4 kHz + low-shelf +4 dB).
The two Time Shift takes were risers peaking at the cut-off; they are reversed so the shift hits on the
key press and decays. Takes were chosen by measurement (level, onset, clipping) — **not yet listened to**
on real speakers or a phone. Build size +1.5 MB (dist/audio).
Tests: 119/119 unit (+25 audio asset checks) · smoke 40/40 (+4 audio checks: files decode, bed plays
from files, SFX from files, Past filter) · touch 20/20 · Trials 27/27.

## Milestone 4 — Chapter 1: The Ancient Forest (spec §11, §23)
| Deliverable | Status |
|---|---|
| Levels 1–4 | ✅ The Waking Grove · The Forest Gate (renumbered, extended) · The Thornwood · The Heartwood |
| Time Core discovery | ✅ Level 1 altar; no Time Shift (and no Core on Aaron's wrist) before it; saved flag |
| Learn Time Shift / Echo Sight | ✅ Level 1 (3 shifts, each one required) / Level 2 mural; later levels start with both |
| Aerin's recruitment in Level 3 | ✅ campaign recruitment, saved in `unlockedCharacters`; she offers alternative routes in L3–L4 |
| Puzzles | ✅ era-keyed key-stone door, plant mechanism (vine opens a door), three-root sequence across both eras, Fracture Rift |
| Hidden areas & collectibles | ✅ one hidden place per level; memories, relics, data logs, Time Shards in every level of the chapter |
| Major encounter | ✅ the Fracture Rift set piece in L4 (no boss — the first boss is Chapter 4, §12; no combat) |
| Chapter ending | ✅ chapter-ending card on completing L4, badge "The Forest Remembers" |
| Progression | ✅ unlocks, Continue across levels, Chapters screen (all 20 levels, unbuilt ones "In development"), Next Level |
| Achievements | ✅ 6 badges from save data (no gallery screen yet) |
| Aaron always has a solution | ✅ continuous headless Aaron-only run through every level |

Fixed on the way: Aaron could ride a moving platform but not walk on it (Rapier controller vs kinematic
body — movers are now fixed bodies moved each step); a 0.8 m crevice between two Past stairs in L4 trapped
Aaron (stairs now adjacent); tall rockfalls drew as a floating chunk over an invisible wall (now a boulder pile).

Tests: 179/179 unit (+13 Level 1, +16 Level 3, +13 Level 4, +18 progression/achievements, +2 Level 2) ·
smoke (Level 2) · touch · Trials · new campaign E2E — results in `TESTING_CHECKLIST.md`.
All headless SwiftShader at ~10 fps with emulated input — not a real device.

## Pop-up art pass (user request, 2026-12-17)
Hints, lore cards, the level-complete (score) screen and the Chapters screen now use generated art from
`public/ui/`: an ornate slate frame (9-slice `border-image`), a Time Core completion seal and a Chapter 1
forest banner. **ForgeGUI could not be used** — the account is out of credits (648 of the 1,600 each asset
needs; nothing was charged). The art was generated with ElevenLabs instead (398 credits, see
`ASSET_MANIFEST.md`). Reviewed in screenshots at 1280×720 and on a 844×390 landscape phone viewport.

Then, also with ElevenLabs: **realistic painted portraits** of Aaron, Aerin, Kael and Nyra (HUD and
Character Select; 676 credits) and **15 painted icons** (Time Shift, the four abilities, interact hand, jump,
characters, lock, objective and the five finds; 294 credits) on the touch buttons, HUD, prompts, finds and
level locks. The old SVG icons and portraits stay as a fallback. Touch controls now step aside while a panel
is open. The in-game 3D models keep their original box style (a portrait-matched rebuild was tried and withdrawn at the
user's request) — see DEVELOPMENT_LOG. The white glint beside Aaron's head (the spawn waystone's
crystal standing right behind him) is fixed.

## Milestone 5a — Chapter 2: The Sunken Ruins (spec §11, §23)
- Level 5 · The Drowned Causeway and Level 6 · The Stillwater Vault are built and playable; Kael joins in Level 6.
- New environment theme (flooded ruins, rising/draining water, ElevenLabs backdrops, Chapter 2 banner).
- Sculpted characters are shown on every launch; Classic box is a Settings choice for the current session.
- 6 of 20 levels were built at this point; see the top of this file for the present state.

## Not done / not claimed
- A debug APK builds (2026-12-23). No release-signed APK or AAB yet: that needs a private key owned by the project owner.
- No physical Android testing.
- Not publish-ready: procedural placeholder art, AI audio not yet listening-checked, 6 of 20 levels built; no ruins-specific music or water ambience yet.
- Chapters 1–2 have not been play-tested by a person; level timing and difficulty are untuned.
- No achievements/badge gallery screen and no world map yet.

## Next
Per spec §23 the next milestone is the world beyond Chapter 1 (Sunken Ruins, Levels 5–6, Kael). Before that,
worth doing: a person playing Chapter 1 end to end on a phone; a badge gallery / world map; bundle size (separate WASM).

**Update:** Optional sculpted (Meshy) character models with idle/walk/run/jump animation, toggled in Settings → Characters (the box style stays the default). All characters are drawn 1.2× larger. Not tested on a phone.
