# Asset Manifest

Almost all visual content in the build is **original and generated in code**. The exceptions are the
two painted backdrops, generated with **ForgeGUI** (an AI image service), and all sound effects, the
ambience and the music, generated with **ElevenLabs** (AI audio) for this project. The scenery uses scans
from **Poly Haven** (CC0, see the end). No third-party fonts are bundled. No asset is presented as final.

| Asset | Type | Source | Licence | Final? |
|---|---|---|---|---|
| **Original logo picture** `branding/timefold-logo.png` (1254×1254) — kept as the source of the logo below; not shown in the game | PNG / WebP | supplied by the project owner (2026-12-23) as the permanent logo; other sizes made by `scripts/make-logo.py` | supplied by the owner | **final** |
| **Logo and app icon** `branding/logo-hero.jpg` + `branding/logo-wordmark.png` → Android icons and splash, browser and website icons, store icon, lobby badge; the wordmark alone on the title, loading and menu screens (all by `scripts/make-logo.py`) | JPG 2048², PNG 2400×523 | Google Nano Banana Pro (`gemini-3-pro-image`) through ElevenLabs, flow `3RUgtdAJEeWeWc7NGDkM`: Aaron `RCFJsh9aes8IlJMecOEP`, broken clock `lspzr4p9p9ufnL6Hwcr7`. Letters: Saira Condensed Black, SIL Open Font License. Original art; other games' icons were looked at for composition only |
| Earlier emblem `branding/timefold-logo-ingame.png` — kept, no longer shown | PNG | ForgeGUI, from the owner's picture |
| UI icons `src/ui/icons.ts` (Time Shift, ability, jump, characters, pause, lock, fullscreen, interact) | inline SVG | hand-written for this project | project-owned | final-style placeholder |
| Character portraits `src/ui/portraits.ts` (Aaron, Aerin, Kael, Nyra) | inline SVG | hand-written for this project from the character bible | project-owned | placeholder (to be replaced by painted key art) |
| Aaron model + animation | procedural code (`AaronModel.ts`) | original | project-owned | placeholder |
| Forest terrain, ruins, bridge, gate, stairs, shrine, decor | procedural geometry (`props.ts`) | original | project-owned | placeholder |
| Surface textures: soil, grass, moss, rock, masonry, bark, leaf, metal | procedural canvas textures (albedo/normal/roughness) generated at load (`realism.ts`) | original | project-owned | interim — replaceable 1:1 by authored/CC0 PBR sets |
| Trees, ferns, grass | procedural instanced geometry | original | project-owned | interim |
| Sky, clouds, sun, environment lighting | GLSL shader + runtime PMREM | original | project-owned | interim |
| Far backdrop, Present `public/environments/backdrop-present.jpg` | 1376×768 painting (JPEG q84 from PNG) | ForgeGUI `generation_image` (thumbnail), job `666e6981-a563-4770-a428-130519651496`, 2026-12-17; source PNG sha256 `6ff891b2…66fc` | AI-generated on the user's ForgeGUI account — **check ForgeGUI's terms for commercial use before publishing** | interim |
| Far backdrop, Past `public/environments/backdrop-past.jpg` | 1376×768 painting (JPEG q84 from PNG) | ForgeGUI `generation_image` (thumbnail, Present image as reference), job `02e7e82f-c058-45f4-93d9-faff837f8e2f`, 2026-12-17; source PNG sha256 `6abb0a9e…38fd` | as above | interim |
| Post-processing | three.js addons (EffectComposer, GTAO, UnrealBloom, Output) | three.js | MIT | engine code |
| 22 sound effects `public/audio/sfx/*.mp3` | mono MP3 96 kbps, 0.26–2.7 s | ElevenLabs `eleven_text_to_sound_v3`, flow `hUkAR76fUpsRYT6aXq82`, 2026-12-17 (one take picked per sound — generation ids in the table below) | AI-generated on the user's ElevenLabs Starter plan — **check ElevenLabs' terms for commercial use before publishing** | interim |
| Forest ambience loop `public/audio/ambience/forest-loop.mp3` | stereo MP3 96 kbps, 20 s, generated with `loop: true` | ElevenLabs `eleven_text_to_sound_v3`, generation `0YV5ko0xSvfXdahKoAWU` | as above | interim |
| Adventure music `public/audio/music/adventure-theme.mp3` (both eras; the Past runs it through a warm filter) | stereo MP3 112 kbps, 120 s, instrumental, about −18 LUFS | ElevenLabs `eleven_music_v2_5`, flow `jnVqg0n9twzfEG3omWCh`, take `SkfgeeudUnqGRaOuqDCX` (second of two, chosen by measurement: steady ~99 BPM). Not listening-checked |
| Battle music `public/audio/music/battle-theme.mp3` (fades in when a fight starts, out when it is over) | stereo MP3 112 kbps, 90 s, instrumental, about −16.5 LUFS | flow `Uq2hazBvL1LML49wOjHM`, take `gfBvkgQwxfgi3Qhh2dMb` (first of two: constant energy, ~150 BPM). Not listening-checked |
| Weapon models | procedural three.js geometry (`characters/WeaponModel.ts`) | original | project-owned | **placeholder** |
| Synth fallback SFX + pad | WebAudio synthesis (`AudioSystem.ts`) — plays only while a file is still decoding or if it fails to load | original | project-owned | fallback |
| Chronari glyphs, order marks, mural | canvas-drawn textures (`environments/glyphs.ts`) | original | project-owned | **placeholder** |
| Priestess echo, relic, memory shards, shrine door | procedural three.js geometry (`levels/Mechanisms.ts`) | original | project-owned | **placeholder** |
| Aerin, Kael, Nyra models; recruit NPCs | procedural three.js geometry (`characters/CharacterModel.ts`) | original | project-owned | **placeholder** |
| Vine seeds/bridges, generators, mechanical gate, unstable stones, lift, ability field/bursts | procedural three.js (`levels/Mechanisms.ts`, `levels/Platforms.ts`, `effects/AbilityEffects.ts`) | original | project-owned | **placeholder** |
| Pop-up frame `public/ui/panel-frame.jpg` (hints, lore cards, level-complete, Chapters — drawn as a 9-slice CSS `border-image`) | 768×512 JPEG q82 from a 1536×1024 PNG | ElevenLabs `gpt-image-2.5-sunburst`, flow `CsY3qeFuDkvKxUlL7X3M`, generation `7OBUdzKgs3BQGknk1NIV`, 2026-12-17; source sha256 `fb783474…4477` | AI-generated on the user's ElevenLabs Starter plan — **check ElevenLabs' terms for commercial use before publishing** | interim |
| Loading-screen key art `public/ui/loading/key-art-1280.webp` (+ `key-art-960.webp` for phones): Aaron leaping between the ruined Present and the golden Past; text-free, everything on it is live | 1280×720 WebP (205 KB) and 960×540 WebP (123 KB) from a 1280×720 PNG | ElevenLabs `gpt-image-2.5-sunburst`, flow `U0zfK4c4RupqmAQ5eGVM`, generation `OA2qUZs8KXyRt6wCVHmG` (433 credits), 2026-12-23, with Aaron's portrait generation as reference; source sha256 `0109cddf77ba…` | AI-generated on the user's ElevenLabs Starter plan — **check ElevenLabs' terms for commercial use before publishing** | interim |
| Completion seal `public/ui/seal-complete.png` | 231×256 PNG with alpha (black background flood-filled out with ImageMagick, trimmed) | ElevenLabs `gpt-image-2.5-sunburst`, generation `H0BfaPuaDAWS2lhHhvVl`; source sha256 `f29d6faa…67c0` | as above | interim |
| Chapter 1 banner `public/ui/chapter1-forest.jpg` (Chapters header, complete-screen header) | 960×540 JPEG q80 from a 1280×720 PNG | ElevenLabs `gpt-image-2.5-sunburst`, generation `QGdjynTMEytM8GrhbLmJ`; source sha256 `7f728cfc…7e7` | as above | interim |
| Character portraits `public/ui/portraits/{aaron,aerin,kael,nyra}.jpg` (since 2026-12-23 cut from the reference pictures in `branding/characters/`, so they match the 3D models; before that, painted) (HUD profile, Character Select; the SVG portraits stay underneath as the fallback) | 320×320 JPEG q84, face crop 720×720+152+10 of a 1024×1024 PNG | ElevenLabs `gpt-image-2.5-sunburst`, flow `CsY3qeFuDkvKxUlL7X3M`, 2026-12-17 — Aaron `zTmL16BAalQSxNhGiWiM` (src `93de4133…88ba`), Aerin `7vdFUl0knX1kMslQPAl0` (`31e719cb…5ad2`), Kael `XBSuPv02Ku9heOSrhmIC` (`1741e5f9…def6`), Nyra `bKY7fFxy07K2pBFzo6wB` (`5f5de5c8…ff17`); prompts written from `CHARACTER_BIBLE.md` | as above | interim — the 3D models are still procedural and look simpler than these paintings |
| Painted icons `public/ui/icons/*.png` — gameplay: time-shift, echo-sight, nature, temporal, technology, interact, jump, characters, lock; finds: memory, relic, log, shard, secret, objective (touch buttons, HUD, prompts, locks, finds; the SVG icons stay underneath as the fallback; pause and fullscreen stay SVG) | 128×128 PNG with alpha. Sliced from two icon sheets on black: alpha from brightness (glows fade out), colour un-premultiplied (`slice_icons.py` method in DEVELOPMENT_LOG) | ElevenLabs `gpt-image-2`, flow `CsY3qeFuDkvKxUlL7X3M`, 2026-12-17 — sheet A (3×3) `zWNAsLOsJsSM1z4VzeF6` (src `1c2ddc31…f745`), sheet B (3×2) `I08zEAmFr9Sj9mlvyVU5` (src `33b6eae1…f9c5`) | as above | interim — made for dark backgrounds |
| Sunken Ruins backdrops `public/environments/ruins-present.jpg`, `ruins-past.jpg` | 1376×768 JPEG from 16:9 PNGs | ElevenLabs `gpt-image-2.5-sunburst`, flow `LqOXp31H3v53Xkd2wqGC`, 2026-12-17; source sha256 present `bcee6b38…75c4`, past `0dec4302…ef96` (~190 credits for both) | as above | interim |
| Chapter 2 banner `public/ui/chapter2-ruins.jpg` | 960×540 crop of the Present ruins backdrop | as above | as above | interim |
| Water surface, colonnades, flagstone tint (Sunken Ruins) | procedural three.js + canvas ripple normal map (`environments/AncientForest.ts`, `environments/themes.ts`) | original | project-owned | placeholder |
| UI styling | CSS | original | project-owned | interim |
| Fonts | system font stacks (no files) | OS | n/a | interim |

## ElevenLabs audio — picks and edits
All takes were generated in ElevenLabs flow `hUkAR76fUpsRYT6aXq82` on 2026-12-17: 4,051 credits in all (account usage 20,039 → 24,090 of 40,000).
One take per sound was picked by measurement, not by ear (no clipping, sound starts promptly, usable
level); a listening pass on real speakers/headphones is still to do. Edits: leading silence trimmed,
loudness matched (−18 dBFS RMS over the audible part, peaks ≤ −1 dBFS), 3 ms fade-in / ≤50 ms fade-out,
down-mixed to mono. Music: peak-normalised only (+0.7 dB). Ambience: +22.1 dB (the take was very quiet).
Processing script: `scripts/audio/process-elevenlabs.py` (kept for re-runs; needs ffmpeg + numpy).

| Sound | ElevenLabs generation id | Edit |
|---|---|---|
| `jump` | `yFXG8qY5EeHRBHfQmAiH` | lead trim 0.029 s, -3.2 dB |
| `land` | `mZv8Mnmcmy6RppP545Tx` | lead trim 0.0 s, +2.8 dB |
| `shiftPast` | `svenBrJEWV6lAHBLfZ8p` | reversed (the take was a riser that peaked at the cut-off); lead trim 0.0 s, -0.4 dB |
| `shiftPresent` | `HepOoVud9VjD7gkwZnaA` | reversed (the take was a riser that peaked at the cut-off); lead trim 0.0 s, +0.9 dB |
| `deny` | `NgSdwfOzhdzkTZR9byYs` | lead trim 0.0 s, +1.7 dB |
| `checkpoint` | `NZqDBZsKYVNSNiGScHnk` | lead trim 0.0 s, -5.3 dB |
| `solve` | `QxckdAJfsuu1ROGYh09G` | lead trim 0.0 s, -4.7 dB |
| `ui` | `oir9Nm8xpIefGQmhSO92` | lead trim 0.006 s, +11.0 dB |
| `echoOn` | `IDnrfIGE0WJohhOqM3Ps` | lead trim 0.075 s, +11.8 dB |
| `echoOff` | `HRh3gylXCKu4YRFgkwVP` | lead trim 0.0 s, +20.6 dB |
| `awaken` | `VAxNHFlu9oUHHXYG6kus` | lead trim 0.045 s, -6.3 dB |
| `stone` | `QV7u38zHTtb7sY9MQrA9` | lead trim 0.0 s, +0.3 dB |
| `wrong` | `00TDowUjUdPqtDrrGw6K` | lead trim 0.002 s, -5.6 dB |
| `door` | `rCftIKg3YazgzyME36q6` | lead trim 0.121 s, -2.5 dB |
| `collect` | `nXHU2XafY8vQuPKaKNaB` | lead trim 0.0 s, +1.7 dB |
| `dormant` | `SKGiGtLOo0FMBErNQPF1` | lead trim 0.0 s, +10.2 dB |
| `switch` | `r6sLyIKsr7mOvvuU6QVt` | lead trim 0.029 s, -7.6 dB |
| `recruit` | `c1ebzctcPwRXR8PNPzIk` | lead trim 0.0 s, -4.7 dB |
| `grow` | `ttI6OAFJLTUbUWjjuon6` | lead trim 0.133 s, +6.0 dB |
| `power` | `TaOV9EyS0P9k9i19aduW` | lead trim 0.01 s, -1.1 dB |
| `fieldOn` | `59AlEy77BsT0eu9wbLL7` | lead trim 0.017 s, -3.1 dB |
| `fieldOff` | `d1zuoeMWD9l7Nk2wTNtm` | lead trim 0.0 s, +1.8 dB |

## Third-party code
three (MIT), @dimforge/rapier3d-compat (Apache-2.0), vite/vitest/typescript (MIT/Apache-2.0, dev only).

## Rules for adding assets
1. Record source URL, author, licence and date here before committing.
2. Only original, commissioned, or clearly licensed (e.g. CC0) assets.
3. Put files under `public/{models,textures,audio,environments,animations}`; GLB preferred for models.

## Sculpted character models (Meshy, replaced 2026-12-23)

| File | Source | Notes |
|---|---|---|
| `public/models/characters/{aaron,aerin,kael,nyra}.glb` (all nine in `website/public/models/characters/`) | reference picture (Nano Banana Pro, through ElevenLabs) → Meshy image-to-3D → auto-rig → shared movement clips → `scripts/characters/` | about 26,000 triangles (11,000 the head), textures 2048 px colour and 1024 px normal and roughness (WebP), 1.7–2.2 MB each; clips idle, walk, run, jump, talk |
| `branding/characters/*.jpg` | Nano Banana Pro | the nine full-body reference pictures; the profile portraits are cut from them |

Each has its own standing pose and a signature move (`idle`, `power`), written by hand in `scripts/characters/poses.mjs` at no credit cost.
Meshy credits: **327** (nine models 270, nine rigs 45, four movement clips 12). How they are finished: `scripts/characters/README.md`.

| Character | Model task | Rig task |
|---|---|---|
| Aaron | `01a2a459-be4d-701f-8ab1-c0646ba0d956` | `01a2a45f-0c51-703d-8892-b37f81d33f7f` |
| Aerin | `01a2a45b-e06a-7684-a68d-b8a40334f141` | `01a2a45f-0c57-741a-91b1-526d6ca4cfaf` |
| Kael | `01a2a45b-fdff-7358-9c70-ee0b1b983c1b` | `01a2a45f-0c9d-72fc-8334-232a5e85670e` |
| Nyra | `01a2a45c-0fa7-7575-a16f-c8bd0ad1a59a` | `01a2a45f-0c68-7477-922f-74ff4090628a` |
| Solaris | `01a2a45b-ded7-713e-a75a-f3f524fd4ca6` | `01a2a45f-2a22-7204-8558-0587506e0c04` |
| Vexa | `01a2a45b-ee57-70cb-a9e3-c8b0faaabc76` | `01a2a45f-2a6e-77d9-881d-f62a96fe35b8` |
| Orion | `01a2a45b-fd6a-7037-8459-884b57bd7404` | `01a2a45f-2c5c-714a-a290-5fc956b94974` |
| Lyra | `01a2a459-d155-73fe-a57f-eb3d573f914d` | `01a2a45f-2cfe-7476-8667-5748690b9608` |
| Darius | `01a2a45c-0dec-77f0-997e-b4fb7b2bd874` | `01a2a45f-4a1d-735d-bfb6-4bab30f75406` |

The first set (140 credits, made from the painted portraits) is replaced: its faces were only half attached to the head bone, so they came apart when the head turned.
Usage is governed by Meshy's terms of service for paid-plan outputs. Check those terms before commercial release.

## Sculpted monster models (Meshy, 2026-12-23)

| File | Triangles | Preview task → texture task |
|---|---|---|
| `public/models/enemies/shadowling.glb` | 7,000 | `01a2a2dc-c7a2-77a1-a5df-f45c4de7864f` → `01a2a2dd-dfbc-716c-927a-3d8e51bc5605` |
| `public/models/enemies/thornCrawler.glb` | 10,332 | `01a2a2dc-dbee-758e-93b5-25cf67c31349` → `01a2a2dd-edc5-778a-8646-5a82abd88bf0` |
| `public/models/enemies/crystalStalker.glb` | 8,500 | `01a2a2fb-e144-71b8-8136-e483c570b743` → `01a2a2fe-0da0-735f-b396-32a4d501b49c` |
| `public/models/enemies/chronariDrone.glb` | 8,500 | `01a2a2fb-ecbf-748f-8333-76ef2205c9b0` → `01a2a2fe-1803-70cf-a630-a81daa36f7d0` |
| `public/models/enemies/echoWisp.glb` | 5,000 | `01a2a2dc-e8aa-757e-9edb-a5982a21c8e0` → `01a2a2dd-f92c-7329-9fb1-0f9c4532084c` |
| `public/models/enemies/guardian-body.glb` | 9,998 | `01a2a2dc-f564-77e8-b4e1-7d494b4fbbcd` → `01a2a2de-0665-7541-be84-3f725bbb754f` |
| `public/models/enemies/guardian-fist.glb` | 4,000 | `01a2a2dd-011d-701e-b304-c711c8e87acc` → `01a2a2de-108f-73e2-b684-b1c47df8ac3d` |

Text to 3D from original descriptions, with the user's Meshy account: **210 credits** (30 each; the last two for Enemy Milestone 4). The originals were 28–127 MB;
they were simplified and their textures made WebP (1024 px; the fist, Stalker and Drone 512 px), 2.5 MB in all. They have no skeleton: the game moves them in code
(`src/enemies/SculptedEnemy.ts`). The procedural bodies remain as the fallback when a file cannot be loaded.
Check Meshy's terms before commercial release.

Added for Enemy Milestone 6 on 2026-12-24, **90 credits** (30 each), slimmed the same way:

| File | Triangles | Preview task → texture task |
|---|---|---|
| `public/models/enemies/riftHound.glb` | 9,000 | `01a2a646-eba8-775b-ae45-4b34b9c9b71d` → `01a2a648-9609-76ca-a06a-4f156ec9260a` |
| `public/models/enemies/memoryPhantom.glb` | 9,000 | `01a2a646-f73e-71dc-954e-845a1f277e87` → `01a2a648-95de-703e-8244-59c03e564887` |
| `public/models/enemies/warden-body.glb` | 10,494 | `01a2a646-dcad-7615-b471-aa30f371919d` → `01a2a648-95f4-700c-ac18-d36cd8895ab4` |

## Star icon (2026-12-23)
`public/ui/star.webp`: from the mission icon sheet described in `website/docs/ASSET_MANIFEST.md`.

## Chapter 3 art (ElevenLabs `gpt-image-2.5-sunburst`, 2026-12-23)

| File | Generation | Credits |
|---|---|---|
| `public/environments/canyons-present.jpg` | `pU18RE1E44Po1my6Kyoj` | 95 |
| `public/environments/canyons-past.jpg` | `Q5sfOmcZg5LV7JSb9ekQ` (edit of the Present picture) | 216 |
| `public/ui/chapter3-canyons.jpg` | crop of the Present picture | — |

There is no new audio: the canyons use the existing music and ambience.

## Chapter 4 art (ElevenLabs, 2026-12-24)

| File | Generation | Credits |
|---|---|---|
| `public/environments/city-present.jpg` | `7H1hMLSvlnbAiz2GYjPJ` | 95 |
| `public/environments/city-past.jpg` | `o8JrPBE2afBBrme02Mpn` (edit of the Present picture) | 216 |
| `public/ui/chapter4-city.jpg` | crop of the Present picture | — |

The street bell, steam, overload and phantom sounds are synthesised in code; nothing was recorded or generated for them.

## Combat (Enemy Milestones 1–3) — effects made in code

| Asset | Made with | Status |
|---|---|---|
| Shadowling aura, reach strip, health bar, alert diamond, shadow; simple body as fallback | procedural three.js (`src/enemies/EnemyView.ts`) | in use with the sculpted model |
| Thorn Crawler burst thorns; simple body as fallback | procedural three.js (`ThornCrawlerView`) | in use with the sculpted model |
| Crystal Stalker shell; drone aiming line, charge light and bolts; control post; simple bodies as fallback | procedural three.js (`CrystalStalkerView`, `ChronariDroneView`, `CombatEffects`, `ControlPostView`) | in use |
| Sounds `crystalUp`, `crystalBreak`, `droneShot`, `droneOff`, `droneOn` | synthesised | recorded files missing |
| Echo Wisp halo, motes, return ring; simple core as fallback | procedural three.js (`EchoWispView`) | in use with the sculpted model |
| Weapon visuals (Chrono Blade, Vine Staff, Twin Blades, Gauntlets) | energy-arc effect in the character's colour (`src/effects/CombatEffects.ts`); no weapon models | **placeholder** |
| Spawn warning column | procedural three.js (`CombatEffects.ts`) | placeholder |
| Attack button icon | inline SVG `ICONS.attack` (`src/ui/icons.ts`); no painted PNG like the other buttons | placeholder |
| Combat sounds: swing, enemyHit, enemyDefeat, enemyWarn, enemyTelegraph, enemyLunge, playerHurt, encounterClear, thornBurst, wispFade, wispReturn | WebAudio synth (`playSynth` in `AudioSystem.ts`); no audio files are fetched | **placeholder**: no recorded or generated files |

| Stillwater Guardian halo, core, shutters, ward, waves; simple statue as fallback | procedural three.js (`src/bosses/GuardianView.ts`) | in use with the sculpted model |
| Time Spear (shaft, blade, clock ring, bands, beam) | procedural three.js (`src/bosses/TimeSpearView.ts`) | **placeholder**: no model file exists |
| Guardian sounds: guardianWake, Slam, Wave, Open, Block, Phase, Fall, spearFree, spearClaim | WebAudio synth | **placeholder**: no recorded or generated files |

**Still missing:**
- a Time Spear model;
- skeletons and animation clips for the monsters (they glide, lean and squash; their arms and legs do not move);
- 4 weapon models;
- attack animations for the 4 sculpted characters (the Meshy rigs have only idle, walk, run and jump);
- 20 combat sound files (11 for enemies, 9 for the guardian and spear);
- a painted attack icon.

The monster models above are the only generated combat assets.

## Scanned scenery (Poly Haven, 2026-12-24)

All from polyhaven.com under **CC0** (free for any use, no credit needed). Shrunk, recoloured and packed into `public/scenery/` (6.2 MB) with
`scripts/scenery/` (`fetch.py` downloads, `models.mjs` simplifies, `cards.mjs` photographs grass and trees, `pack.py` packs).

| Kind | Poly Haven names |
|---|---|
| Surfaces | forrest_ground_01, forest_ground_04, rocky_terrain_02, mossy_rock, rock_face_03, medieval_blocks_03, monastery_stone_floor, bark_brown_02, rust_coarse_01, old_planks_02 |
| Models | rock_moss_set_01, rock_moss_set_02, fern_02, weed_plant_02, dandelion_01, tree_stump_01, dead_tree_trunk, street_lamp_01 |
| Pictures made from models | grass_medium_01, tree_small_02, jacaranda_tree |

## Chapter 5 art and the journey map (2026-12-24)

Nothing was generated for these; they are made from pictures the project already had.

| File | Made from |
|---|---|
| `public/environments/caverns-present.jpg` | `website/public/regions/echo-caverns.jpg`, resized |
| `public/environments/caverns-past.jpg` | the same picture, regraded warm |
| `public/ui/chapter5-caverns.jpg` | crop of the Present picture |
| `public/ui/journey-map.jpg` | the website's painted world map (kept; since 2026-12-25 the travel map uses `journey-land.jpg`) |
| `public/ui/icons/ruby.png` | the website's `ui/skills/ruby.png` |

The Echo Guardian uses the Stillwater Guardian's sculpts in another colour. Rubies, false walls, inscriptions, rings and light columns are made in code.

## Temporal Peaks (Levels 20–25, 2026-12-25)

| Asset | File | Source | Credits | Licence | Status |
|---|---|---|---|---|---|
| Mountain backgrounds, Present and Past | `public/environments/peaks-*.jpg` | ElevenLabs, Nano Banana Pro | 1,522 for the two | generated for this game | in use |
| Snowy fir trees (cut-outs) | `public/scenery/firs.webp` | ElevenLabs, Nano Banana Pro | 609 | generated for this game | in use |
| Snow surface | `public/scenery/snow-*.webp` | Poly Haven `snow_field_aerial`, `snow_floor` | 0 | CC0 | in use |
| Cliffs and boulder | `public/scenery/peaks-rocks.glb`, `cliffA/B/C-*.webp`, `boulderA-*.webp` | Poly Haven `mountainside`, `rock_face_02`, `rock_face_01`, `namaqualand_boulder_04`, packed by `scripts/scenery/peaks.mjs` | 0 | CC0 | in use |

Made in code: the mountainside itself, rounded snow beds, icicles, ice cracks, wind ridges, glitter, footprints and kicked-up snow
(`src/environments/snowland.ts`, `src/effects/SnowTracks.ts`).

## Fine scenery (Poly Haven, 2026-12-25)

All CC0, 0 credits. Workshop: `scripts/scenery/hd/` (run from `game/` with a folder `work/`): `dl.py` fetches, `studio.mjs` photographs the scanned plants as cards with normals, `models.mjs` and `leaves.mjs` make the shapes, `pack.py` the pictures, `enc.sh` the KTX2 files (needs Basis Universal, `BASISU=`).

| Files | Made from | Status |
| --- | --- | --- |
| `public/scenery/hd/<surface>-*.ktx2` (13 surfaces, 2048 px colour) | forrest_ground_01, forest_ground_04, leaves_forest_ground, brown_mud_leaves_01, rocky_terrain_02, mossy_rock, rock_face_03, medieval_blocks_03, monastery_stone_floor, bark_brown_02, rust_coarse_01, old_planks_02, snow_02 | in use |
| `leaves`, `grass-cards`, `brush`, `trees` (`.ktx2`) | tree_small_02, island_tree_01/02, jacaranda_tree, grass_medium_01/02, grass_bermuda_01, nettle_plant, celandine_01, periwinkle_plant, fern_02, shrub_sorrel_01 | in use |
| `trees.glb`, `land.glb` and their skins | tree_small_02, island_tree_01/02, rock_moss_set_01/02, tree_stump_01/02, dead_tree_trunk(_02), dry_branches_medium_01, bark_debris_01, fern_02 | in use |
| `public/environments/forest-present.jpg`, `forest-past.jpg` | HDRI photograph monks_forest | in use |
| `public/basis/*` | Basis Universal transcoder from three.js (Apache 2.0) | in use |

The earlier `.webp` pictures stay: devices whose graphics chip cannot keep pictures packed use them.


## World map in 3D, hero cards and the logo line (2026-12-25)

Made in code from what the project already had; no credits were used for these files. One ElevenLabs reference picture of an island was made first (609 credits) and not used: it looked like a toy.

| File | Made by | From |
|---|---|---|
| `website/public/map/{height.bin,normal,cover,land,noise,roads}` | `website/scripts/map/bake.py` | computed land (rain erosion), no outside source |
| surfaces on the 3D map | read at run time | the game's own CC0 scans in `public/scenery/hd` |
| `public/ui/journey-land.jpg`, `src/progression/journeyView.ts` | `website/scripts/map/travel.mjs` | a picture of the 3D map |
| `public/ui/heroes/*.webp` | `scripts/make-hero-art.py` | the approved `branding/characters/*.jpg`, background removed |
| `branding/logo-tagline.png` and every logo size | `scripts/make-logo.py` | the approved logo plus the line BEYOND THE TIME (Saira Condensed, OFL) |
