# Testing Checklist

Results below are from real runs in the cloud container on 2026-12-16/17. **No physical Android device
has been tested.** Browser runs use headless Chromium with SwiftShader (CPU software rendering), so frame
rates there (10–15 fps) say nothing about real-device performance.

## Latest full run — 2026-12-24, Milestone 8: Echo Caverns, Echo Guardian, Rubies, journey map (all executed here)

| Check | Result |
|---|---|
| Typecheck, `npm test` | ✅ 576 / 576. New: `echoCaverns`, `journey` |
| `smoke:caverns` 20 (new) | ✅ Levels 12 and 13 with real key presses, all four phases of the Echo Guardian, a phone |
| `smoke:journey` 11 (new) | ✅ the walk on the map, a chapter unfolding, tap to skip, reduced motion, phone and desktop |
| `smoke:lag` 25 | ✅ after a fix, now also Levels 12 and 13. The sparkle of a pickup was built during play; it is now prepared while loading |
| smoke 42 · skills 38 · combat 30 · touch 27 · campaign 27 · trials 27 · loading 25 · canyons 24 · city 23 · advanced 22 · guardian 16 · screens 16 · pastself 15 · sculpted 15 · combat2 14 | ✅ all passed, five of them in a second or later run (below) |
| Website | ✅ 77 / 77 unit, 157 / 157 end-to-end |
| Middle frame time, Milestone 7 → 8 (software rendering, only for comparison) | Level 2: 87 → 87 ms; Level 5: 62 → 61 ms |
| Real Android phone, a person judging the difficulty | ❌ not done |

First run: `smoke`, `trials` and `campaign` gave the hero a fixed number of seconds to walk, too few on a slow computer, and `campaign` still expected 11 levels;
`combat2` had a test player that stepped back too far and never struck. Those four were faults of the tests. `lag` found a real one, fixed.
After that small fix the unit tests and these five suites were run again; the other browser suites ran on the build just before it.

## Earlier full run — 2026-12-24, Milestone 7: smooth play, scenery, balance (all executed here)

| Check | Result |
|---|---|
| Typecheck, `npm test` | ✅ 533 / 533. New: `balance`, `comfort`, `smoothMotion` |
| `smoke:lag` 15 (new) | ✅ nothing is built or uploaded during play in Levels 3, 8 (light picture) and 10 (richest) |
| smoke 42 · skills 38 · combat 30 · touch 27 · campaign 27 · trials 27 · loading 25 · canyons 24 · city 23 · advanced 22 · guardian 16 · screens 16 · pastself 15 · sculpted 15 · combat2 14 | ✅ all passed. Skills needed a second run: its test waited a fixed 6 s for something that takes 4 s of game time |
| Website | ✅ 72 / 72 unit, 147 / 147 end-to-end |
| Middle frame time, old → new as a weak phone starts (software rendering, only for comparison) | Level 1: 177 → 143 ms; Level 5: 146 → 110; Level 11: 171 → 122 |
| Android app | ✅ built, signature verified (debug), 57.1 MB. Not installed anywhere |
| Real Android phone, a person judging the difficulty | ❌ not done |

Milestone brief §17: 1 no enemies in Levels 1–2, 2 first enemy in Level 3, 3 beginner enemies in 3–7, 4 stronger ones after 7, 5 distinct behaviours,
6 visible warnings, 7 abilities against enemies, 8 Time Spear, 9 boss phases, 10 nothing blocks the way, 12 puzzles and saves: covered by the runs above.
**11 (Android browsers): only on an emulated phone.**

## Earlier full run — 2026-12-24, Enemy Milestone 6: Abandoned City and the Warden (all executed here)

| Check | Result |
|---|---|
| Typecheck, `npm test` | ✅ 486 / 486. New: `abandonedCity.test.ts` (every level crossed with the real physics), `combatM6.test.ts` (hound, phantom, Warden) |
| `smoke:city` 23 (new) | ✅ Levels 9–11 with real key presses, the Warden's four phases, the chapter ending, a phone |
| smoke 42 · skills 37 · combat 30 · touch 27 · campaign 27 · loading 25 · canyons 24 · advanced 22 · guardian 16 · screens 16 · pastself 15 · sculpted 15 | ✅ all passed; skills and campaign needed a second run alone |
| combat2 14 | ✅ alone; one check failed beside another suite (as before) |
| trials 27 | ✅ 27/27 on the third run. Two earlier runs failed on walks with a fixed number of seconds. The commit before this milestone passed 27/27 on the same machine; the frame rate is the same or better |
| Website | ✅ 72 / 72 unit, 147 / 147 end-to-end |
| Frame rate against older levels (software rendering, only for comparison) | Levels 9–11: 3.0–3.4; Levels 1, 4, 6, 8: 3.2–4.0 |
| Android app | ✅ built, signature verified (debug), 54.5 MB |
| Real Android phone, listening to the new sounds, a person judging the difficulty | ❌ not done |

## Earlier full run — 2026-12-24, stances, signature moves and power effects (all executed here)

| Check | Result |
|---|---|
| Typecheck, `npm test` | ✅ 433 / 433. New: every hero has a signature move, its cut fits, and the effects file matches the website's |
| smoke 42 · skills 37 · combat 30 · touch 27 · campaign 27 · loading 25 · canyons 24 · advanced 22 · guardian 16 · screens 16 · pastself 15 · sculpted 15 (3 new) | ✅ all passed |
| trials 27 | ✅ alone |
| combat2 14 | ✅ 14/14 alone. Beside another suite one check had failed (the last Thorn Crawler was not cleared in time) |
| Website | ✅ 72 / 72 unit, 147 / 147 end-to-end |
| Android app | ✅ built, signature verified (debug) |
| Real Android phone, listening to the new voices | ❌ not done |

## Earlier full run — 2026-12-24, new character models, posture and running (all executed here)

| Check | Result |
|---|---|
| Typecheck, `npm test` | ✅ 431 / 431 |
| smoke 42 · skills 37 · combat 30 · touch 27 · campaign 27 · loading 25 · canyons 24 · advanced 22 · guardian 16 · screens 16 · pastself 15 · combat2 14 · sculpted 12 | ✅ all passed |
| trials 27 | ✅ 27/27 alone. Beside another suite 3 checks had failed (the player was not at the waystone in time) |
| Speed against the previous version, same machine, Levels 2 and 6 | 3.2–3.3 new, 3.2–3.4 old frames a second (software rendering, medium quality) |
| Website | ✅ 70 / 70 unit (9 new: every face is one piece with the head, all five movements present), 153 / 153 end-to-end alone. Beside another suite one check had failed (title sound 0.33 s from the picture) |
| Android app | ✅ built, signature verified (debug) |
| Real Android phone | ❌ not done |

## Earlier full run — 2026-12-23, Combat Milestone 5, new music, long roads (all executed here)

| Check | Result |
|---|---|
| Typecheck, `npm test` | ✅ 431 / 431. New: `roads.test.ts` crosses every road and wins every fight with real physics |
| skills 37 (new) · combat 27 · combat2 14 · guardian 16 · canyons 24 · advanced 22 | ✅ all passed |
| screens 16 · touch 27 · loading 25 · campaign 27 · sculpted 12 · pastself 15 | ✅ all passed |
| smoke 42 · trials 27 | ✅ passed. With another suite beside them each timed out on one check; alone (smoke) and in a second run (trials) all passed. The smoke wait is now longer |
| Speed against the previous version, same machine | Level 2: 16.2 / 12.2 frames a second, Level 3: 8.8 / 8.7, Level 8: 11.7 / 11.0 (new / old, software rendering, readings vary by a few frames) |
| Website | ✅ 61 / 61 unit, 149 / 149 end-to-end |
| Real Android phone, listening to the music, difficulty for a person | ❌ not done |

## Earlier full run — 2026-12-23, Past Self, stars and Missions (all executed here, on the code of commit `cd9fccb`)

| Check | Result |
|---|---|
| Typecheck, `npm test` | ✅ 374 / 374 (13 new) |
| `smoke:pastself` (new) | ✅ 15/15. The test helper moves the player between places, so its times are not real play times |
| smoke 42 · touch 27 · screens 16 · loading 25 · campaign 27 · trials 27 | ✅ all passed |
| combat 25 · combat2 14 · guardian 16 · canyons 24 · advanced 22 · sculpted 12 | ✅ all passed |
| Website | ✅ 61 / 61 unit, 140 / 140 end-to-end |
| Android APK | ✅ built, signature verified (debug) · ❌ not run on a real phone |

## Earlier run — 2026-12-23, new loading screen and lobby

| Check | Result |
|---|---|
| Typecheck, `npm test` | ✅ 361 / 361 |
| `smoke:loading`, rewritten for the new screen | ✅ 25/25 |
| smoke 42/42 · touch 27/27 · screens 16/16 · campaign 27/27 · sculpted 12/12 | ✅ smoke first had 41/42 ("Echo Sight recharges" timed out) beside another suite, then passed in full alone |
| trials, combat, combat2, guardian, canyons, advanced | not run again: only the loading screen changed in the game. Last results below |
| Website | ✅ 55 / 55 unit, 135 / 135 end-to-end |
| Known unsteady check | "drag pans the map" failed in 3 full website runs in which other work shared the machine, then passed in 7 logged replays and the final full run. The cause was not found; the suite now prints the pointer events if it fails again |
| Android app | ✅ built, signature verified (debug) |
| Real Android phone | ❌ not done |

## Full run — 2026-12-23, Enemy Milestone 4 (all executed here, on the code of commit `dc9f0d3`)

| Check | Result |
|---|---|
| Typecheck, `npm test` | ✅ 361 / 361 |
| New: `smoke:advanced` (Crystal Stalker, Chronari Drone, the loading hall) | ✅ 22/22 |
| Other browser suites | ✅ smoke 42/42 · touch 27/27 · loading 25/25 · trials 27/27 · campaign 27/27 · sculpted 12/12 · combat 25/25 · combat2 14/14 · guardian 16/16 · screens 16/16 · canyons 24/24 |
| Website | ✅ 48 / 48 unit, 118 / 118 end-to-end |
| Android app | ✅ built, signature verified (debug) |
| Real Android phone | ❌ not done |
| Difficulty for a person | ❌ not play-tested; only simulated players |

## Earlier full run — 2026-12-23, Chapter 3 and sculpted monsters (all executed here)

| Check | Result |
|---|---|
| Typecheck, `npm test` | ✅ 23 files, 336 / 336. New: Levels 7–8 played from start to goal with real physics, as Aaron alone and with each companion; the enemy limit; model files (one mesh, size and triangle limits) |
| New: `smoke:canyons` (Levels 7–8 with real key presses, reload, sculpted monsters, fallback without the model files, phone hint and button) | ✅ 24/24 |
| Other browser suites | ✅ smoke 42/42 · touch 27/27 · loading 25/25 · trials 27/27 · campaign 27/27 · sculpted 12/12 · combat 25/25 · combat2 14/14 · guardian 16/16 · screens 16/16. combat2 first failed 2 checks because the test looked for the wisp one level too high in the scene; the test was corrected, its limits were not changed. Trials needs the machine to itself: it failed checks beside another suite and passed alone |
| Website | ✅ 48 / 48 unit, 118 / 118 end-to-end |
| `./gradlew assembleDebug` | ✅ debug APK built, signature verified |
| Real Android phone, speed with the new models | ❌ not done |
| Difficulty for a person | ❌ not play-tested; only simulated players |

## Earlier full run — 2026-12-23, Enemy Milestone 3, phones and desktops (all executed here)

| Check | Result |
|---|---|
| Typecheck, `npm test` | ✅ 21 files, 297 / 297 |
| New: `smoke:guardian` (the whole fight with real key presses, the spear, the save, touch) | ✅ 16/16 |
| New: `smoke:screens` (6 window sizes, every panel, a touch laptop) | ✅ 16/16 |
| Other browser suites | ✅ smoke 42/42 · touch 27/27 · loading 25/25 · trials 27/27 · campaign 27/27 · sculpted 12/12 · combat 25/25 · combat2 14/14. Trials and campaign failed checks (4 and 1) while three suites shared the machine, and passed in full when run again with only each other |
| After the last change (no optional fight once the guardian falls) | ✅ unit tests, guardian, combat and combat2 repeated; the other suites were not |
| Website | ✅ 48 / 48 unit, 118 / 118 end-to-end (3 new checks at 2560×1440) |
| `./gradlew assembleDebug` | ✅ debug APK built, signature verified |
| Android app | ✅ built, signature verified (debug) |
| Real Android phone | ❌ not done |
| Difficulty of the guardian for a person | ❌ not play-tested; only simulated players |

## Earlier full run — 2026-12-23, Android app and new logo (all executed here)

| Check | Result |
|---|---|
| Typecheck, `npm test` | ✅ 19 files, 271 / 271 |
| Browser suites | ✅ smoke 42/42 · touch 27/27 · trials 27/27 · campaign 27/27 · sculpted 12/12 · loading 25/25 · combat 25/25 · combat2 14/14. Smoke, loading and sculpted each failed one check while two suites shared the machine, and passed in full when run alone |
| `./gradlew assembleDebug` | ✅ 31.6 MB debug APK with the lobby (15.2 MB before it); signature verified; every file of the web build is inside it |
| Back button (browser with a simulated Android bridge) | ✅ closes Settings, pauses, resumes, minimises from the main menu |
| Menu and loading screen at 1280×720, 915×412 and 640×360 | ✅ reviewed in screenshots, nothing cut off |
| Lobby in the app (browser with a simulated Android bridge, 915×412 and 640×360) | ✅ opens on the lobby, Play Game, Back to Lobby, saved level shown; Back steps checked at 915×412 |
| After the lobby change | ✅ website 46 / 46 unit, 115 / 115 end-to-end; game 271 / 271 unit, smoke 42/42, touch 27/27, loading 25/25 (the other game suites were not repeated) |
| Android 14 emulator (no hardware acceleration here) | ⚠️ installs, starts, logo splash shown full screen in landscape. The emulator's WebView then crashes; a plain text page in the same shell crashes identically, so the lobby and game could not be seen running on Android |
| Android app | ✅ built, signature verified (debug) |
| Real Android phone | ❌ not done |

## Earlier full run — 2026-12-23, Enemy Milestone 2 (all executed here, SwiftShader Chromium)

| Check | Result |
|---|---|
| `npx tsc --noEmit`, `npm run build` | ✅ clean |
| `npm test` (Vitest): 19 files, **271 / 271** | ✅ new `combatM2.test.ts` (16): Crawler leash, both-sides burst, steady wind-up, punish window; Wisp hover, fade / reappear outside its reach, untouchable while faded, Echo Sight reveal, one attacker at a time; L4–L6 encounters valid, optional, clear of puzzle mechanisms; real L4, L5 and L6 simulated from the arena through the active fight to the goal |
| `npm run smoke:combat2` (new), **14 / 14** | ✅ L4: Crawlers appear, reach strip on both sides, cleared with real F presses. L5: wisp fades (opacity 0.07) with a return marker, Echo Sight reveals it (0.6), cleared with real F presses. L6: mixed group appears, never two attackers at once during a 40 s watch. No page errors |
| Existing suites re-run | ✅ smoke 42/42 · touch 27/27 · trials 27/27 · campaign 27/27 · sculpted 12/12 · loading 25/25 · combat 25/25 |
| Android app | ✅ built, signature verified (debug) |
| Real Android phone | ❌ not done |

Not covered by an automated check: clearing the Level 6 fight with key presses, and the new enemies on
a touch-emulated phone (the touch attack button itself is covered in Level 3 by `smoke:combat`).

## Earlier full run — 2026-12-23, Enemy Milestone 1 (all executed here, SwiftShader Chromium)
| Check | Result |
|---|---|
| `npx tsc --noEmit` | ✅ clean |
| `npm test` (Vitest): 18 files, **255 / 255** | ✅ — new: `combat.test.ts` 37 (registry, no enemies in L1–2, state machine, AI, telegraph ≥ 0.5 s, Level 3 ground probe, spawner distance/warning, pool + cap, attack token, weapons, vitality, encounter rules incl. Ruby/L12 and one-time rewards, full fights) and `thornwoodCombat.test.ts` 1 (real Level 3 sim: route walked through the active fight to the goal, nothing blocks it) |
| `npm run build` | ✅ |
| `npm run smoke:combat` (new), **25 / 25** | ✅ — L1 and L2 have no combat; L3 shows vitality HUD; warning column before spawn; spawn ≥ 6 m away; wind-up telegraph drawn; lunge costs a pip; real F presses defeat both Shadowlings and clear the encounter; views pooled; no restart after clear; Past makes them dormant and harmless; knock-down → waystone, full vitality, re-armed; touch: blade button only in L3, ≥ 48 px, no overlap, tap swings; vitality panel overlaps no other HUD panel; no page errors (re-run after the clear-view HUD change) |
| Existing suites re-run after the combat and clear-view HUD changes | ✅ smoke 42/42 · touch 27/27 · sculpted 12/12 · trials 27/27 · campaign 27/27 · loading 25/25 |
| Physical Android device | ❌ **not tested** — touch checks use Pixel 7 landscape emulation only |
| Save compatibility | ✅ by design + unit tests: only a new `storyFlags` key; the existing save tests pass unchanged |

Note: SwiftShader draws ~3–4 frames/s in this container, so game time runs slower than wall time in the
browser tests; that says nothing about speed on real devices.

## Latest full run — 2026-12-17, Milestone 4 + painted pop-ups, portraits and icons
| Check | Result |
|---|---|
| `npm test` (Vitest): 14 files, **179 / 179** | ✅ — wakingGrove 13, thornwood 16, heartwood 13 and progression 16 are new in M4 (headless Rapier traversal of Levels 1, 3 and 4; unlock order, replay, achievements, no grinding gate). The others: forestGate 22, trials 23, audioAssets 25, characters 8, echoPuzzle 11, input 8, movement 6, save 6, spec 5, timeState 7 |
| `tsc --noEmit` + `vite build` | ✅ |
| `npm run smoke` (keyboard play of Level 2) | ✅ 42 / 42 |
| `npm run smoke:touch -- --shots` (Pixel 7 landscape emulation) | ✅ 23 / 23 — includes painted HUD portrait, all 4 portraits in Character Select, and painted icons loaded on the ability, Time Shift, interact, jump and characters buttons |
| `npm run smoke:trials` | ✅ 27 / 27 |
| `npm run smoke:campaign -- --shots` (Chapters, Levels 1→4 unlock, Time Core, replay) | ✅ 24 / 24 |

Still SwiftShader in headless Chromium, not a phone.

## Milestone 4 — Chapter 1 (Levels 1–4)
- [x] Each level is solvable by Aaron alone where the spec requires it (headless traversal, every level)
- [x] Level 3 needs Aerin and Level 4 needs Aerin + Aaron together; Aerin joins in Level 3 as the spec says
- [x] Locked levels refuse to start; replaying a finished level keeps progress; hidden places are optional
- [x] Screenshots `docs/screenshots/m4-01 … m4-09` reviewed (Chapters fresh/progress, Level 1 start, Time Core, complete, Thornwood with Aerin, Heartwood chamber, fracture rift, rockfall)
- [ ] Human playtest of Levels 1–4: is every puzzle readable without the hints? difficulty curve? time per level?
- [ ] Rockfall and moving-platform timing on a real phone frame rate

## Painted pop-ups, portraits and icons (ElevenLabs art)
- [x] Level Complete, Chapters, hint and lore panels use the painted frame; the seal and chapter banner load (1280×720 and 844×390 phone landscape reviewed; buttons stay visible on a short screen)
- [x] Realistic portraits: HUD and all four Character Select cards (locked ones dimmed with a padlock)
- [x] 15 painted icons: touch buttons, HUD Time Shift / ability box, objective, finds counter, complete screen finds, Chapters locks; SVG fallback stays underneath if an image fails
- [x] Touch controls and the fullscreen button hide while a panel is open (they used to cover Character Select)
- [x] 3D models rebuilt from the portraits: close-ups of all four (`docs/screenshots/characters-faces-front.png`, `characters-full.png`) and in-game shots reviewed; all suites re-run (179 unit, 42 / 23 / 27 / 24 E2E)
- [x] Drawn faces (eyes, brows, nose, lips) replace the photo faces: close-ups of all four reviewed; all suites re-run (179 unit, 42 / 23 / 27 / 24 E2E)
- [x] White glint beside Aaron's head gone (spawn waystone moved aside) — checked in `m4-02-level1-start.png` and `touch-hud.png`
- [x] Box-style characters restored (user's choice); all suites re-run (179 unit, 42 / 23 / 27 / 24 E2E)
- [ ] Check the characters on a real phone at gameplay distance
- [ ] Icons and portraits on a real phone screen: size, sharpness, readability in daylight
- [ ] First-load time with the extra ~0.9 MB of UI art on mobile data

## Automated — `npm test` (Vitest) — 63 / 63 passed (2026-12-17, Milestone 2)
| Suite | Tests | Result |
|---|---|---|
| spec.test.ts — 8 chapters/20 levels (4+2+2+3+2+2+3+2), chapter names, 4 characters, Aerin L3 / Kael L6 / Nyra L10, switch rules | 5 | ✅ |
| save.test.ts — defaults, sanitising, round-trip, failing storage, reset, level puzzle state | 6 | ✅ |
| echoPuzzle.test.ts — Echo Sight lock/activate/early end/expiry/recharge/fade, sequence puzzle progress/wrong/reset/restore | 11 | ✅ |
| movement.test.ts — accel, coyote, buffer, variable jump, fall clamp, ceiling | 6 | ✅ |
| timeState.test.ts — toggle, cooldown, safety veto, presence | 7 | ✅ |
| input.test.ts — edges, merge, disabled, deadzone, rect overlap, keyboard tap latch, no auto-repeat retrigger | 8 | ✅ |
| forestGate.test.ts — **headless Rapier traversal**: chasm impossible in Present, Past bridge, gate blocks, shift-back allowed, rubble regression, cliff too high, unsafe shift refused, **full solution incl. Echo Gate with Aaron alone**; Echo Gate: door blocks, tree unjumpable in Past, Echo locked until mural, wrong order resets, lit stones survive shifts, hidden-path climb only with Echo Sight, paths never materialise inside Aaron, echo-only/era-only pickups, collectibles reachable, save restore | 20 | ✅ |

## Type check / build
- `tsc --noEmit` ✅ clean · `vite build` ✅ (bundle warning: 5.1 MB JS — known debt)
- `npm run package:itch` ✅ produces `release/TIMEFOLD_ITCHIO.zip` (1.76 MB, `index.html` at root)

## Browser E2E — `npm run smoke` (Playwright, plays the whole puzzle with keyboard input)
| Run | Result |
|---|---|
| `--quality=low` Milestone 2 (2026-12-17): full playthrough incl. mural → Echo Sight → echo-only memory → tree blocks in Past → Star/Sun → Moon dormant in Present → Past Moon opens door → shrine; memory behind door | ✅ 36/36 (×3 runs; one earlier run 28/36 from slow-frame overshoot past the mural, fixed in the test with `approach()`) |
| `--quality=high --shots` Milestone 2 | ⚠️ 2× DPR screenshot timeout under SwiftShader (same as before); Echo screenshots taken with a 1× script instead |
| `--quality=low` after icon/touch fix (2026-12-17), incl. new stub-corner regression check | ✅ 20/20 |
| `--quality=low` (default) after realism pass | ✅ 19/19 |
| `--quality=high` after realism pass | ⚠️ 14/19 — game still reached the shrine with no errors; timed key-holds expired because software rendering runs the sim below real time. Not a gameplay bug (headless traversal is authoritative). |
| `--quality=high --shots` (2× DPR) | ⚠️ screenshot timeout under SwiftShader (2560×1440 + GTAO on CPU) |
| Earlier M1 runs (pre-realism) | 19/19, one flaky 18/19 and one 16/19 (timing); goal check made robust |

## Touch E2E — `npm run smoke:touch` (Playwright, Pixel 7 landscape emulation, touch events)
✅ 18/18 (Milestone 2): adds locked ✦ state, E button awakens Echo Sight at the mural, ✦ opens it, ✦
glows while active. Earlier ✅ 14/14 (2026-12-17): SVG icons on all touch buttons and fullscreen, painted HUD portrait, no button
overlap, joystick moves Aaron (x 0 → 7.46), jump button, Time Shift tap → Past → Present, character
select shows 4 portraits / 3 locks, Close, Pause, Ability toast, no page errors.
Emulated touch in desktop Chromium — **not** a real phone.

## Visual review (screenshots in `docs/screenshots/` and `docs/screenshots/realism/`)
- [x] Menu logo not clipped at 1280×720 and 844×390
- [x] Present/Past grade, IBL swap, echo holograms, bridge, gate, cliff, shrine at high/medium/low
- [x] No console errors at low/medium/high
- [x] Touch HUD + character select portraits/icons (`docs/screenshots/touch-hud.png`, `touch-character-select.png`)
- [x] Echo Sight at high: mural awakened, Echo view at the mural (hidden steps, memory shard), glyph stones
  Present vs Echo (order marks, priestess echo) — `docs/screenshots/echo/`; Echo Sight on emulated phone (low,
  DOM overlay only) — `docs/screenshots/touch-echo-sight.png`
- [ ] Echo Sight readability on a real phone screen / in bright light

## Milestone 3 — character system
- [x] `tests/characters.test.ts` (8): switch limit, checkpoint-only, free return to Aaron, locked characters, recruitment levels
- [x] `tests/trials.test.ts` (24): level validation; every Aaron route incl. one continuous Aaron-only run to the goal;
  Aerin bridge + canopy; Kael field holds stones and slows the lift; lift carries a rider and never crushes;
  Nyra generator opens the gate; state restore; nothing turns solid inside the player
- [x] `npm run smoke:trials` 27/27: menu, recruit all three, refusal away from a waystone, Esc closes select,
  locked cards, switches 3→0 and the 4th refused, free return to Aaron, T denied for companions, vine bridge,
  Kael crosses the rift, Nyra opens the gate, Trials complete, campaign save untouched
- [x] Screenshots `docs/screenshots/m3-01 … m3-07` reviewed (menu, Aerin joins, select, Aerin bridge, Kael field, Nyra generator, complete)
- [ ] Character select and ability buttons on a real phone

## ForgeGUI backdrop / touch hand icon
- [x] Backdrop reviewed in both eras at high and low, at the start and on the raised plateau (no page errors)
- [x] Touch E2E: interact button has the hand SVG and no letter; prompt hides the keyboard E (20/20)
- [ ] Backdrop on a real phone: load time on mobile data, colour on an OLED screen

## ElevenLabs audio
- [x] All 24 files decode in headless Chromium; bed plays from files; SFX play from files (smoke 40/40)
- [x] Past era switches the bed to the warm filter (state check)
- [ ] **Listen** to every SFX in context on speakers and headphones (picked by measurement only)
- [ ] Music loop seam and ambience loop seam inaudible over 3+ minutes
- [ ] Mix balance on a phone speaker (SFX vs music vs ambience); volumes sliders
- [ ] Load time of the 1.5 MB audio on mobile data (synth fallback covers the wait)

## Manual checklist — still TO DO on real hardware
- [ ] Android mid-range phone (Chrome): FPS at auto preset, thermal after 10 min
- [ ] Android low-end phone: low preset ≥ 30 fps
- [ ] Touch: stick dead-zone feel, button reach in landscape, notch safe areas
- [ ] iOS Safari sanity check
- [ ] Gamepad on desktop Chrome/Firefox
- [ ] Audio unlock on first tap; volumes persist
- [ ] Save persists across reload; Continue resumes at checkpoint/era
- [ ] Capacitor APK install & run (needs Android SDK — not available in this container)

## Sculpted characters (automated, SwiftShader)
- [x] `npm run smoke:sculpted`: 9/9 (load, walk, jump, switch to Aerin, restore Classic, no page errors)
- [x] vitest 179/179, smoke 42/42, touch 23/23, trials 27/27, campaign 24/24, after the 1.2× size change
- [ ] Sculpted style on a physical Android phone (not done; GLB load time / FPS unknown on device)

## Milestone 5a — Chapter 2 (automated)
- [x] Levels 5 and 6 headless traversal: every required step with Aaron only; Aerin/Kael routes; secrets; goals (`tests/sunkenRuins.test.ts`, 22 tests)
- [x] Campaign e2e: Chapters lists 14 levels in development; Levels 5–6 locked until reached; Level 6 shows Ch.2; "Talk to Kael" prompt; Kael recruited and saved
- [x] Sculpted e2e: sculpted on launch; Classic kept for the session (reload); sculpted again on a new launch
- [ ] On a phone: Levels 5–6 play-through, water and backdrop look, performance in the ruins

## Loading screen (`npm run build && npm run smoke:loading`)
- [x] Screen is in the HTML and visible before any script; logo and painting load; no menu sections, only tip arrows/dots.
- [x] Percentage never goes backwards and never runs ahead of the real progress; stays below 100% while a file is held back.
- [x] Tips switch by ‹ ›, by dot and every 7 s on their own; pointing at the panel holds them.
- [x] A failed optional file (ambience 404) is skipped and reported; the game still starts.
- [x] Fades to the title menu, or plays the level asked for by autostart; Level change shows "Opening …" first.
- [x] Game script blocked → error message with Reload after 30 s.
- [ ] On a real Android phone and a slow connection (not done here).
