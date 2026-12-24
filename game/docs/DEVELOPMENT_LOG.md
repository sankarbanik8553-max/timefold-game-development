# Development Log

## 2026-12-16 — Milestone 1
- Scaffolded Vite + TS + Three.js + Rapier + Vitest project (`TIMEFOLD_MULTIPLATFORM`).
- Built config for chapters/levels/characters/abilities/controls/physics/graphics from the spec.
- Fixed-step loop, kinematic player with coyote/buffer/variable jump; side-view camera.
- Ancient Forest environment; Forest Gate level data; temporal objects with echoes; Time Shift FX.
- Keyboard/gamepad/touch input; HUD, menus, settings, character select; IndexedDB save; synth audio.
- Bugs fixed (found via headless traversal tests): Rapier false-grounded at ledges cancelling jumps;
  1.1 m pit between ruin steps; 2 m hole before the cliff; rubble overlapping Aaron blocking shift-back;
  chasm crossable in Present (stubs shortened to 5.8 m gap); shrine dais blocking walking.
- Smoke test: detached preview server + process-group kill (orphaned server held port);
  robust goal check; logo clipping on the main menu fixed.
- Added `scripts/package-itch.mjs`.

## 2026-12-16 — Realism pass (Milestone 1.5)
- `environments/realism.ts`: tileable fBm noise → albedo/normal/roughness for 8 surface types; world UV baking.
- PMREM sky IBL per era; sky shader sun disc/halo/clouds; PCF soft shadows (PCFSoft removed upstream).
- `effects/PostFX.ts`: HDR MSAA composer, GTAO (excludes shafts/particles/grass/sky), bloom, grade.
- Grass: instanced, wind vertex shader, unflipped normals for double-sided blades (fixed black backfaces).
- Canopies: welded vertices for smooth normals (fixed faceting); trunks with root buttresses.
- Aaron: RoundedBox parts, MeshPhysical cloth sheen / leather clearcoat / glossy eyes.
- Presets extended; adaptive step-down AO → bloom → resolution; `?quality=` and `?noadapt` URL flags.

## 2026-12-17 — Icons, portraits & touch controls fix (user report: "character paint and icons not working")
- **Critical:** `TouchInput` was created but never added to `InputManager`, so on-screen controls drew
  but did nothing. Fixed in `Game.ts` (`this.input.add(this.touch)`).
- Unicode glyph icons (⟲ ✦ ▲ 👥 ❚❚ ⛶ 🔒) render as empty boxes on many Android fonts → replaced with
  inline SVG icons drawn in `currentColor` (`src/ui/icons.ts`). Small buttons were missing a text colour.
- Character portraits: HUD used a GPU read-back snapshot and character-select cards only showed a letter.
  Replaced by painted SVG portraits for Aaron, Aerin, Kael and Nyra (`src/ui/portraits.ts`).
- Fullscreen button overlapped the Characters button on phones → moved.
- Tap latch for touch **and keyboard**: a press + release between two input polls (quick tap on a slow
  frame) was lost. Both sources now hold a fresh press for one poll. Unit-tested.
- Bug found while re-running the smoke test: Aaron could get stuck on the far corner of the broken bridge
  stub, unable to walk back. The "wall hit" check judged walls by lack of progress, which also matched
  rounded capsule-vs-corner contacts, zeroing his speed every step. It now requires a near-vertical
  collision normal facing the motion (`Player.hitWall`). Smoke test gained a regression check and steps
  back off the stub before shifting (the shift refusal there is intended).
- New E2E `npm run smoke:touch` (Pixel 7 landscape emulation).

## 2026-12-17 — Milestone 2: Time Core (Echo Sight + first complete puzzle)
- `time/EchoSight.ts` (state machine, eased strength) and `puzzles/SequencePuzzle.ts` — pure, unit-tested.
- `levels/Mechanisms.ts`: murals, glyph stones (era-bound variant), doors, echo symbols / hidden paths /
  ghost replay, relics and memory fragments; events consumed by `Game`. Level data types extended.
- Forest Gate extended with the Echo Gate (mural, hidden steps, giant Past tree, three glyph stones,
  shrine door). `glyphs.ts`: procedural canvas textures for glyphs, order marks and the mural.
- Game: Q/✦ Echo Sight, E interact prompt with names, lore card, HUD Echo meter + collectible counter,
  objectives from data, per-level puzzle state saved and restored, New Game resets progress.
- FX: PostFX `uEcho` grade, DOM Echo overlay (works on Low), 8 new synth SFX.
- Design bugs found by headless tests and fixed: the whole puzzle was solvable in the Past (added the
  Past-only giant tree); hidden steps too narrow for real jumps (widened, re-spaced); column base hop
  overshot; Echo Sight expired mid-climb (6 s → 8 s).
- Visual review: the tree's canopy/branch echo wireframes cluttered the Present → only the trunk now gets a
  temporal echo (`userData.noEcho`). On phones the lore card covered the interact prompt → moved to the
  top, and hints wait until the card closes.
- Smoke test plays the full Echo Gate; added `approach()` to correct slow-frame overshoot. Touch E2E
  awakens and opens Echo Sight with the on-screen buttons.

## 2026-12-17 — Milestone 3: Character System
- `characters/CharacterRoster.ts` — §8 rules (3 switches, waystone only, free return to Aaron,
  recruitment levels), pure and unit-tested. `CharacterModel.ts` — procedural Aerin, Kael, Nyra; the Player
  swaps models at runtime.
- Mechanisms: vine seeds, generators + mechanical gates, recruit NPCs. `Platforms.ts`: unstable stones and
  kinematic lifts that carry the rider and never crush; Kael's field (reuses the EchoSight state machine).
- UI: interactive character select (keys 1–4, tap), per-character HUD and ability colours, Time Shift
  greyed for companions, preview menu mode, "Trials Complete" screen. SFX: switch, recruit, grow, power,
  field on/off. `effects/AbilityEffects.ts`: field sphere and bursts.
- New preview level **Waystone Trials** (`?level=trials`). Companions are lent; nothing is saved.
- Design bugs found by tests and fixed: lift rider check used `grounded`, which flickers while the lift
  accelerates (now `vy ≤ 0.5`); the first rift (3 small stones, 2 m gaps) made full jumps overshoot → a
  continuous 4-stone causeway Kael walks; a 0.6 m trailhead stone blocked the walk → lowered to auto-step
  height; Esc closed the select and then opened pause → only the game loop handles Esc/C now; the
  generator's lore card was headed "Chronari Mural" → per-kind headings.

## 2026-12-17 — ForgeGUI backdrop + touch hand icon
- ForgeGUI: Present backdrop generated, then the Past version with the Present image as reference (same
  composition). Stored as JPEG (≈100 KB + 200 KB). `environments/Backdrop.ts`: two stacked planes, Past
  fades in with the era blend, follows the camera, texture scrolls at 18 % of camera speed (mirrored wrap).
- Visual review found the painting hidden behind the fogged 3D tree rings → mid/far rings dropped in the
  browser (headless sim keeps them); a hard edge where the ground ends → fog-coloured mist band (first
  version was opaque: three.js `alphaMap` reads green, not alpha); the thin boundary walls drew 46 m deep
  as a grey slab → 7 m.
- ForgeGUI 3D, SFX and music: locked on the account's plan (`paid_generation_required`).
- Touch: interact button shows the hand icon; the prompt hides the keyboard "E" on coarse pointers; hint
  text says "hand button". Touch E2E +2 checks (20/20).

## 2026-12-17 — ElevenLabs audio (user request: "Use ElevenLabs for sound effects and music")
- Lean set agreed with the user (~5,300 credits budget): 22 SFX + looping ambience + one music track.
  The 120 s music estimate (6,000 credits) was over budget, so the track was cut to 60 s; actual spend
  4,051 credits.
- First SFX batch hit ElevenLabs' queue limit: the 4th take of each sound was refused (not charged);
  3 takes (2 for checkpoint) were plenty. The music/ambience run call timed out — checked the nodes
  (no generations, no charge) before running it once.
- Picks by measurement (`scratchpad analyze.py`): onset, peak/clipping, RMS; music take chosen for no
  clipping and an immediate start; ambience for the flattest level (±1 dB) with matching ends.
- `scripts/audio/process-elevenlabs.py`: trim, loudness-match, mono SFX, reverse the two shift risers.
- `AudioSystem`: fetch + decode after unlock, synth fallback per sound, `LoopPlayer` crossfade loops
  (one pass always scheduled ahead so background-tab timer throttling can't open a gap), Past-era warm
  filter on the bed, `state()` exposed as `__timefold.audio()`.
- Tests: `tests/audioAssets.test.ts` (Vite glob import — no Node typings in this project); smoke test
  checks decode, file playback and the era filter.


## 2026-12-17 — Milestone 4: Chapter 1, The Ancient Forest (user request: "Continue with Milestone 4")
- New levels as data: `wakingGrove.ts` (L1), `thornwood.ts` (L3), `heartwood.ts` (L4); the Forest Gate
  became L2 (id kept for old saves) with a data log, a Time Shard and a hidden ledge. Registry `levels/campaign.ts`.
- New level data: `secret` triggers (with lore), `shake` hints, `timeCore` altar interactable, vine seeds
  that open doors (plant mechanism), collectible kinds `log` and `shard`, level `intro` / `outro` /
  `chapterEnding`, block styles `thorns` and `crystal` (+ `fracture` material), new pickup meshes.
- `progression/Progression.ts` (pure): unlocks, per-kind finds, hidden places, Continue target, Time Core /
  Echo Sight availability. `progression/achievements.ts`: 6 badges derived from the save.
- Game: start modes (new / resume / play), page-per-level with sessionStorage autostart, Time Core gating
  (HUD, touch button, wrist gem), secrets, shards, badges, level complete with Next Level and chapter ending.
  UI: Chapters screen (8 chapters, 20 levels, unbuilt ones honestly "In development"), HUD counts per kind.
- Bugs found by the headless level runs and fixed:
  - Thornwood: a natural running jump landed in the 1.4 m slot between the two echo stones → stones widened.
  - Heartwood: Aaron wedged in a 0.8 m crevice between two Past stairs → stairs made adjacent.
  - Heartwood rift: Aaron could ride the drifting platform but not walk on it. Isolated in a bare Rapier
    scene: the character controller makes no horizontal progress on top of a kinematic body that is not
    moving that step (0.6 m then stuck; a fixed body: full 2.9 m). Movers are now fixed bodies moved with
    `setTranslation` every step; the Trials lift test still passes.
- Visual review of browser screenshots: the 6 m rockfall drew as a floating chunk over an invisible collider
  (the rubble style was made for knee-high piles) → tall rubble is now a boulder pile around a stone core;
  a pickup lore card stayed visible behind the results → closed on level complete.
- Browser tests: smoke and touch tests now open `?level=2` (New Game goes to Level 1); new
  `scripts/campaign-test.mjs` (`npm run smoke:campaign`) plays New Game → altar → real Time Shift past the
  rockfall → complete → Next Level → reload → Continue → Chapters.

## 2026-12-17 — Pop-up art (user request: "Improve the instructions and other pop out like scoring and chapter manual look using assets from fore gui", then "Otherwise use elevenlabs")
- ForgeGUI first: 9 requests (frame, seal, 5 find icons, 2 banners) were all refused with
  `insufficient_credits` (648 available, 1,600 needed per asset) — nothing generated or charged. The
  account's ForgeGUI library and public catalogue searches returned nothing usable.
- ElevenLabs instead (flow `CsY3qeFuDkvKxUlL7X3M`, `gpt-image-2.5-sunburst`, one take each, 398 credits):
  an ornate slate frame, a Time Core completion seal and a Chapter 1 forest banner → `public/ui/`.
- The frame is a 9-slice CSS `border-image` (`.ornate`), so the gold corners keep their shape on the hint
  bar, lore cards, the level-complete screen and the Chapters screen at any size. The seal's black
  background was flood-filled out to alpha. Image URLs are resolved against the page (`uiArt()`), so the
  relative itch.io base keeps working.
- Level complete: chapter banner + seal header, gold rules around the score rows, Next / Menu pinned to the
  bottom of the panel. Checked on a 844×390 landscape phone viewport, where the first version hid both
  buttons below the fold → banner hidden on short screens, buttons in one row, "Return to Menu" shortened
  to "Menu" there.
- Chapters: Chapter 1 gets a painted header strip; unbuilt chapters stay plain.
- E2E scripts: the preview server now gets 60 s to start and reports its stderr — two suites had failed
  with "preview server did not start" (20 s) right after another suite, before reaching the game.

## 2026-12-17 — Character portraits (user request: "Make a good realistic character profile")
- Four semi-realistic portraits generated with ElevenLabs (`gpt-image-2.5-sunburst`, one take each, 676
  credits), prompts written from the Character Bible looks; face-cropped to 320×320 JPEG (~22 KB each).
- `portraitHTML()` layers the painting over the existing SVG portrait (kept as the fallback while the image
  loads or if it fails, `onerror` removes the image). HUD portrait 52 → 60 px, Character Select 72 → 104 px
  (smaller again on short landscape screens).
- Touch E2E gains two checks: the HUD painting and all four Character Select paintings actually load.

## 2026-12-17 — Painted icons (user request: "Improve other icons also from elevenlabs")
- Two icon sheets from ElevenLabs (`gpt-image-2`, 294 credits): 9 gameplay icons (Time Shift, the four
  abilities, interact hand, jump, characters, lock) and 6 for finds and the objective (memory, relic, data
  log, Time Shard, hidden place, compass).
- Sliced into 128×128 transparent PNGs: each cell's alpha is its brightness (×3.2 above a small black
  floor), colour un-premultiplied, trimmed and centred. Reviewed on the game's navy and on a light
  background (they are made for dark panels only).
- `paintedIcon()` draws the PNG over the existing SVG (fallback on load error); `setPaintedIcon()` swaps the
  ability button and HUD ability icon per active character. Locked / unavailable buttons grey the painting.
  The HUD finds line is now icon + count (names kept for screen readers and as tooltips); the complete
  screen shows an icon over each find count. Pause and fullscreen stay as plain SVG on purpose.
- Touch controls are hidden while a modal panel is open (they used to draw over Character Select);
  Character Select uses the ornate frame like the other panels.

## 2026-12-17 — 3D characters matched to their portraits (user request: "Make all characters in the game exactly like their profile picture")
- ElevenLabs has no 3D generation. ForgeGUI does (image → 3D → rig), but the account is out of credits, so
  no paid request was sent. The procedural models were rebuilt against the portraits instead (0 credits).
- Each head is now a rounded ellipsoid carrying the portrait's own face as a texture (cropped brow-to-chin,
  edges faded into the skin colour, opaque so it shades like the skin). Skin tones sampled from the portraits.
- Hair, outfits and accessories follow the paintings: Aaron's spiky near-black hair, chunky red scarf,
  denim-blue jacket with crossed leather straps and leather wrist cuff; Aerin's long wavy chestnut hair,
  vine-and-leaf circlet, green hooded cloak and leaf-gem brooch; Kael's swept silver hair, purple hooded
  cloak over a black high collar, violet crystal brooch and gold pauldron on the left shoulder; Nyra's auburn
  bun, brass goggles pushed up, headphones round the neck, mustard jacket with harness and tools (her skin
  and hair were also wrong before — now match the portrait).
- Limbs and torso use rounded capsules and a tapered torso instead of boxes. Skeleton, sizes, animation and
  collision are unchanged.
- New dev page `tools/character-preview.html` (run `npx vite`, open /tools/character-preview.html) to compare
  models with the portraits; shots in `docs/screenshots/characters-*.png`.
- Limits: still a stylised low-poly body. At gameplay camera distance the face is ~10–20 px tall and the
  camera often sees the side or back, so hair and outfit carry the likeness. Truly matching the paintings
  needs sculpted, textured and rigged models.


## 2026-12-17 — Drawn faces and the white glint (user requests: "Fix the white glint near Aaron's head…", "just draw eyes nose lips eyebrows in the face like previous character's face")
- **Glint fixed.** Root cause, found by hiding scene objects one at a time and measuring the patch beside the
  head: the cyan crystal on the spawn checkpoint waystone stood directly behind the player, at head height,
  and read as a white glint. The waystone (stone, crystal, light) now stands 0.9 m to the side of the spawn
  point (`LevelRuntime.ts`). Checkpoint triggers are unchanged. Confirmed gone in the Level 1 and touch HUD
  shots.
- **Sculpted 3D models: not possible with ElevenLabs.** It has no 3D generation; the missing capability was
  reported to the connector (`get_more_tools`). ForgeGUI has image → 3D → rig but the account is out of credits.
  No credits were spent this round.
- **Drawn features replace the photo faces** (user's choice). The portrait-crop textures were removed
  (`public/characters/faces/` deleted). Each head now has modelled eyes (white, iris in the portrait's eye
  colour, pupil, upper lid), eyebrows (arched for Aerin and Nyra, straighter for Aaron and Kael; Kael's are
  silver), a nose (bridge and tip) and lips (upper, lower and a mouth line) in the portrait's colours. Pieces
  sit flush on the head's curved surface (`buildFace` in `CharacterModel.ts`) and cast no shadows.
- Dev aid: the debug handle exposes `scene()` and `camera()` for inspection.
- Checks: 179 unit tests; smoke 42/42, touch 23/23, trials 27/27, campaign 24/24. Close-ups regenerated
  (`docs/screenshots/characters-faces-front.png`, `characters-full.png`).

## 2026-12-17 — Box-style characters restored (user request: "Keep the face of characters box shaped like previous… previous characters style was good and perfect")
- `src/characters/CharacterModel.ts` restored exactly to its Milestone 4 version (commit b5e3984): box heads
  with square eyes, box hair, crowns and goggles, original colours. The portrait-matched rebuild and the drawn
  faces from the two entries above are withdrawn from the game (they remain in git history).
- Kept: the white-glint fix (spawn waystone moved aside), the debug `scene()`/`camera()` handle, the painted
  HUD portraits and icons.
- Checks: 179 unit tests; smoke 42/42, touch 23/23, trials 27/27, campaign 24/24. Close-ups regenerated.

## Sculpted characters via Meshy (optional style) + bigger characters

- **Pipeline (Meshy CLI 0.4.0, run from this container):** for each of Aaron, Aerin, Kael and Nyra, the
  existing portrait was turned into a full-body A-pose reference (image-to-image, 9 cr), then image-to-3D
  (smart topology, ~15k target, PBR textures, 15 cr), auto-rigging (5 cr), and two animation presets
  (idle and Jump_Run, 3 cr each, although idle was listed as free). Total **140 Meshy credits**
  (balance 1250 → 1110). Task IDs are in `meshy_output/ids.txt` (git-ignored, local only).
- **Merge:** gltf-transform scripts combined the rigged mesh with the idle, walk, run and jump clips,
  removed horizontal root motion, and compressed the textures to WebP 1024. Output is
  `public/models/characters/{aaron,aerin,kael,nyra}.glb` (~1.0–1.3 MB each, 13,175 triangles, 24-joint skeleton).
- **In game:** `SculptedModel.ts` loads and animates the GLB (idle / walk / run / jump picked from speed
  and grounded state). Settings → Characters toggles **Classic box** (default) and **Sculpted**. The time-core
  gem follows the left-hand bone. Physics and hitboxes are unchanged.
- **Size:** both styles are drawn 1.2× larger (`VISUAL_SCALE` in `CharacterModel.ts`, feet kept on
  the ground, collision capsule unchanged), at the user's request.
- **Tests:** `npm run smoke:sculpted` (9 checks) passes, and all other suites still pass. Not tested on a phone.

## 2026-12-17 — Milestone 5a: Chapter 2, The Sunken Ruins (Levels 5–6) + sculpted characters by default
User requests: "Continue with milestone 5 And make the sculpture character as default", then "make the sculpture
character as permanent… show first when playing and login but after in setting we can change it to classic".
- **Sculpted by default.** Save version 2; `characterStyle` defaults to `sculpted`, and v1 saves migrate to it.
  `Game` loads the style from sessionStorage (`timefold:characterStyle`), not from the save, so every new
  launch starts sculpted; picking Classic in Settings lasts until the tab/app is closed. Headless tests skip
  GLB loading (no `document`).
- **Environment themes** (`src/environments/themes.ts`): `ancientForest` (unchanged look) and `sunkenRuins`
  (blue Present / golden Past grade, flagstone-tinted ground, colonnades instead of trees, sparse grass, a
  procedural water plane that rises in the Present and drains in the Past). `AncientForest.ts` now reads its
  look, backdrop files, floor/shaft colours and water from the theme.
- **Backdrops:** two ElevenLabs `gpt-image-2.5-sunburst` 16:9 paintings (flooded ruins, Present and Past;
  about 190 credits) → `public/environments/ruins-{present,past}.jpg`, plus a crop for the Chapter 2 banner.
  No new audio: the forest music and ambience still play in the ruins.
- **Level 5 · The Drowned Causeway** and **Level 6 · The Stillwater Vault** (Kael recruited at x 41).
  Every required step has an Aaron-only solution; Aerin/Kael routes are optional shortcuts. Details in
  LEVEL_DESIGN.
- **Fixes:** the HUD showed "Ch.1" on every level (now uses the level's chapter); the interact prompt wrote its
  label over the hand icon span, so "Talk to Kael" and "Interact" overlapped (the label has its own
  `.ia-label` span now).
- **Tests:** 205 unit tests (22 new traversal tests for Levels 5–6, 3 save tests); e2e smoke 42/42, touch
  23/23, trials 27/27, campaign 27/27 (new: Level 6 loads with Ch.2, the Kael prompt, recruiting Kael),
  sculpted 12/12 (new: sculpted on launch, Classic kept on reload, sculpted again on a new launch). All in
  headless Chromium with SwiftShader; not on a phone.

## 2026-12-23 — Chapter 3 (Levels 7–8) and sculpted monsters
User requests: "Build Levels 7 and 8", "Design the models of monsters using fore gui", then "Use meshy for 3D sculpture models for monsters".
- **Light beams**: a pure tracer (`LightBeam.ts`) and a runtime (`Beams.ts`) with prisms, mirrors, receivers and light bridges.
- **Crystal Canyons theme**: violet Present, golden Past; the shared rock texture is drawn without its moss colour.
- **Monsters**: ForgeGUI refused 3D generation (it needs a paid plan; nothing was generated or charged), so Meshy was used on the
  user's word. Five models, 150 credits (641 → 491). See ASSET_MANIFEST.
- **Fix**: `maxActive` was not enforced; Level 7 would have had three enemies out at once instead of two.
- **Hints** in Chapter 3 are kept to about three lines on a phone, and a test guards that.

## 2026-12-23 — Enemy Milestone 4: Crystal Stalker and Chronari Drone
- Two behaviours added to the enemy AI: `shielder` (shell, broken by its own pounce or by the Past) and `gunner` (hover, keep away, aim, lock, fire).
- `Bolts` (ranged attacks) and control posts (`EncounterDef.post`) added to combat. Level 8 gained its loading hall.
- Models made with Meshy (60 credits for both), reduced to 8,500 triangles each.
- Fairness bug found by the tests: running towards the drone was hit even with a good reaction. The aim now locks 0.8 s before the shot and the drone hovers higher.
- The browser test at first passed "defeat it" when the drone had only left; it now asks for the fight to be cleared.

## 2026-12-23 — Calm lobby, title screen, profile, new loading art
- Inspired by a Free Fire video the user sent: how the screens are laid out, none of its art or names.
- Lobby: one character in full view on a painted plaza, controls along the edges. The old 3D scenery is gone, which leaves a phone less to draw.
- All nine recorded idle clips stand about 42 degrees turned away; the lobby now centres each clip on the player from its own data.
- The old cyan lamp tinted faces blue; it is a soft warm light now.
- `smoke:loading` was rewritten where it tested the removed arrows and dots: tap, keyboard and going round all five tips are checked instead.

## 2026-12-23 — Past Self, stars, ranks, results
- From Free Fire: missions, ranks and a clear results screen. Left out on purpose: battle royale, currencies, crates and paid rolls.
- The echo was first drawn with added light and went pale green over grass; it is plain translucent cyan (gold in the Past) now.
- On an 800×360 phone the results hid the time behind the buttons; the seal and chapter line give way to the stars there.

## 2026-12-23 — Milestone 5, new music, longer roads and enemies that hold them
- Weapons and skills: first swings pointed the blade backwards; the weapon is now aimed along the swing. The guard button covered
  first the hint, then the toasts on small phones; it now sits above the blade button, below the toasts.
- Roads are laid by cutting each level open on flat ground (`layRoad`), so no puzzle coordinate had to be edited.
- The robot player in `tests/roads.test.ts` first won every fight without a scratch: strikes cancelled every attack. From Level 4 a
  begun attack can no longer be cancelled, and enemies recover sooner.
- A scaled Chronari Drone locked its aim too close to the shot; its wind-up now always leaves the full lock time to dodge.
- Tests that asserted "fights are optional" were rewritten to assert the new rule: the fight cannot be run past, and can be won.

## 2026-12-23 — Battle music, realistic logo, lobby pages on one screen
- Calm level music did not suit fights. Two tracks now cross-fade; `Game.fighting` (an active encounter or an awake guardian) decides.
- Logo: a first painted hero looked like a cartoon beside other games' icons. The second is realistic, on one colour, with plain white letters.
  The letters are set by script, not drawn by the image model, so they stay sharp and spelled right at every size.
- The menu logo was sized by height for a round badge; a wide wordmark filled the screen. It is sized by width now.

## 2026-12-23: New character models, posture and running (user request)
- **Cause of the "dislocated" faces:** in the old skins the jaw was only half tied to the head bone, and the old idle clip swung the head up to 90 degrees. Now every vertex from the jaw up belongs to the head, and every clip keeps the head level.
- All nine heroes were modelled again from realistic full-body pictures with a normal expression; portraits are cut from the same pictures, so picture and model match.
- Pale crack lines on the clothes came from texture seams after simplifying; the detail is now baked onto a new texture layout with extra room for the face.
- Running: new clip with a long stride and driving arms, played at its true ground speed; walk and run change over in step; the body leans into a start and back into a stop, and turns further toward where it runs. The jump is a leap with an arms-out landing (the old clip ran in mid-air).
- The heroes get a little of their own colour as fill light, because the forest is lit from behind.

## 2026-12-24: Stances, signature moves and power effects (user request)
- Every hero stands in their own way instead of sharing one of two idle clips (Aerin, Nyra, Vexa and Lyra with the feet close, weight on one hip and graceful hands), and has a signature move that shows their power.
- In play the move runs from the waist up when a power is used (Time Shift, Echo Sight, vines, slowed time, generators), cut to about a second and a half, so the hero can keep running. Standing still for 11 seconds, they try it out quietly.
- The effects (`src/characters/PowerFx.ts`) are the lobby's, byte for byte; a unit test compares the two files. In play they have no light of their own and fewer sparks, to stay light on phones; reduced motion turns them off.
- On a see-through canvas ordinary added light turned into dark specks over the painted background. The effects now leave the canvas's transparency alone.
- The dark hero needs the opposite of light: smoke and a shade behind her take light away, with purple only at the edges.

## 2026-12-24: Enemy Milestone 6, the Abandoned City and the Warden
- Elite enemies belong to Levels 16 and later, so the owner chose Chapter 4 (Levels 9–11) and its boss first.
- The Warden reuses the guardian's state machine: vents, posts and a sealed phase are data in `GuardianConfig.ts`.
- `EnemySpawner` did not count an enemy in the step it appeared, so "one at a time" fights got two. Found by the Memory Phantom tests; it had been there since Level 8.
- The Warden's model went over the phone budget; it was slimmed again instead of raising the limit.
- Steam as plain cylinders looked like white boxes; it is now three soft sheets with moving noise. Brushed-metal lines looked like planks on gears two metres wide; the city's bronze is mottled.

## 2026-12-24 — Milestone 8: Echo Caverns
- Levels 12 and 13, theme `echoCaverns`, echo kind `veil`, echo paths with a `presence`, collectible kind `ruby`, saved fields `rubies` and `recruited`.
- Echo Guardian: attack `recall`, phases with `echoes` and `flinch`. A simulated fight of 25 seconds showed that three quick strikes ended a phase before
  its second attack; two strikes per opening fixed it.
- The false figures and the real one grow out of the air together: at first the real one was simply there, which gave it away.
- Journey map: a frame's time can lie a little before the moment the animation started, so its clock ran backwards for one frame and reduced motion showed
  a piece of the walk. Found by `smoke:journey`, fixed.
