# Testing checklist

Only results that were actually executed are recorded. Last run: 2026-12-24.

## Automated
| Check | Command | Result |
|---|---|---|
| Type-check + production build | `npm run build` | ✅ passed |
| Unit tests (data, level state, router, characters, game save) | `npm test` | ✅ 77 / 77 |
| End-to-end, desktop 1440×900 + Pixel 7 (with the game synced into `public/game`) | `npm run e2e` | ✅ 157 / 157 |

### What e2e covers
Rubies (2026-12-24): too few Rubies cannot pay; Unlock asks first; Not now spends nothing; three quick taps pay once; the rest of the save is untouched; the lobby shows what is left.
Lobby (2026-12-18): full screen button enters and leaves full screen, Settings › Display › Full screen On/Off does the same, the phone logo stays clear of the two top-right buttons; home is the 3D lobby; menu is exactly Settings, Chapters, Characters as a thin
icon-only rail; logo image loads; World Map tile top-left opens the map and Close map returns to the lobby;
Rubies locked until Level 12; 9 names; Aaron in the centre; Play Game names Level 1; the scene animates;
tapping Aaron makes him introduce himself aloud, tapping again names his power, the name under him opens his skills and story; Settings has all six groups; Graphics: Low is written into the game save (slot1, version 2) and
survives reload; Chapters: only Level 1 playable for a new player; Level 1 panel has Play, Level 3 says
locked; Play Game opens `game/index.html?level=1`, the game starts Level 1 without its title menu and
consumes the start request, no page errors; map states for a new player (Level 1 current, 2–6 locked);
mobile lobby: no overflow, 3 rail icons, name strip above Play Game, name plate above the strip; a tap on the hero makes them speak and the words fit the width.
Earlier checks (map, characters, sounds) are unchanged except where the layout changed:
8 region labels; exactly 50 markers; states (1–13 available, 14–50 planned,
no completed/current/locked without progress); 6/50 counter; region panel + URL + map focus;
level panel (built and unbuilt — unbuilt never claims to be playable); panel Back and browser Back;
zoom buttons, drag, wheel; drag does not select; every nav route; Coming Soon pages for
Progress, Lore, Archives; Chapters shows 8 cards and links to the map; sound on by default,
saved, survives reload, nav toggle; all 7 audio files served; no console errors or failed requests;
mobile: no horizontal overflow, 6 nav items, menu hidden until the menu button opens the drawer (Settings on top), choosing an item navigates and closes it, tap region, tap level, markers ≥ 22 px.
Characters: 9 cards; defaults to Aaron (owned); filter counts 9/1/8/1/2/1/1/4; selecting updates
URL, showcase and details; Solaris has exactly its two skills; Unlock disabled before Level 12 with the
reason; Solaris 3D model loads with his signature move and is animating (frames differ);
he introduces himself; a tap plays his power line, sound and words; no voice buttons, tabs or view buttons;
Full story opens and closes; Aaron's model loads and he speaks too; 9 GLBs and 51 voice clips served;
home is the Characters screen; menu is a vertical rail on the left with Settings on top and content to its right; no Map nav tab; corner mini-map opens the map and Close map returns;
Darius Level 15; unknown id → Aaron; mobile: no overflow, tap
a card → details and showcase scrolled into view; Lyra 3D model loads on mobile; mini-map visible.
Unit (characters): registry contents vs. brief, files exist for every portrait and icon, ownership,
wallet gating, no double purchase, no negative/fractional balance, unknown id, no mutation, filters,
characters route; every character's GLB exists with its signature move; all nine have their lines, every
audio file is present and no line is longer than nine words; ability lines name the character's own skills;
every hero has power effects that end within the move.
Lobby, title and profile (2026-12-23): the bar only moves forward and ends at 100; the title waits for a tap or key, once per visit; the title picture shows while loading, the 3.6 s entrance plays once with its sound, which stops when the lobby opens, then the title loops;
only the chosen character is in the scene;
no controls touch each other or leave the screen on desktop, upright phone and an 800×360 phone with a full party; nothing stands in front of the character;
buttons are at least 40 px on phones; the profile shows a saved game's real numbers and badges; the name is tidied and survives a reload;
missing models still open the lobby; missing scripts say so. The desktop and phone parts run side by side, each in its own browser.
Screenshots: `docs/screenshots/00…21`.

Game project (`../TIMEFOLD_MULTIPLATFORM`), after the landscape-only change: unit 205/205,
smoke 42/42, touch 27/27 (adds: portrait covers the game, takes touches, pauses; landscape again shows Pause/Resume).

## Not yet done (manual)
- [ ] Real phones and tablets (only Chromium device emulation so far)
- [ ] Safari and Firefox
- [ ] Hearing the sounds on real speakers (files verified for presence and level only)
- [ ] Screen reader pass (labels exist; not tested with NVDA/VoiceOver)
- [ ] Keyboard-only pass

## Missions page (2026-12-23, executed)
Unit 61/61, end-to-end 140/140. New checks: the rules match the game's; damaged records are dropped; rank, stars and times come from a real
save; locked levels cannot be started; nothing runs off the side on an upright phone. Screenshot `21-missions.png`.
