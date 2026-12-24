# TIMEFOLD — Visual Reference Guide

Source: the v3.0 master reference sheet supplied with the prompt (one dense infographic).
Every section of that image is mapped below to the system, model, environment, UI or mechanic
that implements it, with its **current status**.

Status keys: ✅ implemented · 🟡 partial / placeholder · ⏳ planned (milestone noted) · 🔁 adapted

> The reference sheet was authored for an earlier Roblox concept ("Platform: Roblox",
> "Technical Architecture (Roblox)", "DataStore"). Per the v3.0 prompt the identity is kept but the
> platform is **Web (Three.js) + Android (Capacitor)**. Those rows are marked 🔁 with the web equivalent.

## 1. Game Overview (top-left panel)
| Reference item | Implementation | Status |
|---|---|---|
| Title "TIMEFOLD – The World That Changes" | `index.html` title, main-menu logo (`src/ui/UI.ts`) | ✅ |
| Platform: Roblox | Web/itch.io + Android via Capacitor | 🔁 |
| Genre: Adventure / Puzzle Platformer | Side-view platformer + Time Shift puzzles | ✅ (slice) |
| Style: Cinematic 3D (2.5D side-view) | Three.js 3D scene, gameplay on z=0 plane, `SideViewCamera` | ✅ |
| Mode: single player, story-driven | Single player; story beats via hints/objectives | 🟡 (cutscenes ⏳ M3) |
| World: Aetheria | `config/levels.ts` chapters, far Chronari towers in backdrop | 🟡 |
| Core mechanic: Time Core | `time/TimeState.ts`, `TemporalObject.ts`, HUD core ring | ✅ Time Shift |
| 8 chapters / 20 levels (4+2+2+3+2+2+3+2) | `config/levels.ts` (`CHAPTERS`, `TOTAL_LEVELS`), asserted in `tests/spec.test.ts` | ✅ data / ⏳ content |
| 4 playable characters | `config/characters.ts` | ✅ data / 🟡 only Aaron playable |

## 2. Core Pillars
| Pillar | System | Status |
|---|---|---|
| Explore (World) | Side-scrolling forest, hidden decor, parallax depth | 🟡 |
| Solve (Puzzles) | Forest Gate puzzle (bridge → gate → stairs) | ✅ 1 puzzle |
| Manipulate Time | Time Shift Present ↔ Past | ✅ |
| Switch Characters | Character Select overlay, 3-switch counter, checkpoint-only rule | 🟡 UI + rules, no other characters yet |
| Switch (Lore) / Progress (Story) | Save system (checkpoint, story flags) | 🟡 |

## 3. Key Art / Logo (centre top)
| Item | Implementation | Status |
|---|---|---|
| Glowing blue serif "TIMEFOLD" + gold subtitle | CSS gradient logo + gold subtitle on main menu | ✅ |
| Floating Chronari ruins, waterfalls | Ruins/pillars in Ancient Forest; waterfalls ⏳ (Sunken Ruins, M3) | 🟡 |

## 4. Story & Lore
| Item | Where | Status |
|---|---|---|
| The Chronari | `STORY_BIBLE.md`; Chronari gate glyphs, statues, gold trim | 🟡 |
| The Chrono Engine | `STORY_BIBLE.md` | ⏳ (Time Lab ch.7) |
| The Great Fracture | Present-era ruin state of every temporal object | 🟡 |
| The Keeper | `STORY_BIBLE.md` (final boss) | ⏳ |
| Your Journey | Objective text chain in Forest Gate | 🟡 |

## 5. The World: Aetheria (map)
| Region | Levels | Status |
|---|---|---|
| 1 Ancient Forest | 1–4 | ✅ environment + prototype level ("Forest Gate") |
| 2 Sunken Ruins | 5–6 | ✅ `sunkenRuins` theme |
| 3 Crystal Canyons | 7–8 | ✅ `crystalCanyons` theme: bare violet rock, glowing crystal, floating stones |
| 4 Abandoned City | 9–11 | ⏳ |
| 5 Echo Caverns | 12–13 | ⏳ |
| 6 Temporal Peaks | 14–15 | ⏳ |
| 7 Time Lab | 16–18 | ⏳ |
| 8 Final Timeline | 19–20 | ⏳ |
| World map screen | — | ⏳ M4 |

## 6. Playable Characters
| Character | Look in reference | Model | Status |
|---|---|---|---|
| Aaron – The Time Explorer | dark spiky hair, red scarf, teal jacket, brown strap, wrist Time Core | `characters/AaronModel.ts` procedural (rounded PBR parts, cloth sheen, glowing wrist core) | 🟡 placeholder model, animations procedural |
| Aerin – The Nature Keeper | long brown hair, leaf crown, green cloak | `characters/CharacterModel.ts` procedural (leaf circlet, long hair, moss cloak) | 🟡 placeholder model (M3) |
| Kael – The Time Walker | silver hair, dark hooded coat, purple crystal | `characters/CharacterModel.ts` procedural (silver hair, purple long coat, gold pauldron; no hood yet) | 🟡 placeholder model (M3) |
| Nyra – The Engineer | brown hair, goggles+headphones, yellow jacket | `characters/CharacterModel.ts` procedural (goggles, bun, orange/gold jacket, tool belt; no headphones yet) | 🟡 placeholder model (M3) |

## 7. The Time Core (main mechanic)
| Ability | System | Status |
|---|---|---|
| Time Shift (Past ↔ Present) | `TimeState` + `TemporalObject` + `LevelRuntime.setEra`, colour grade, ring FX, audio | ✅ |
| Echo Sight | violet-blue reveal, HUD meter, ✦ state | ✅ M2 |
| Time Resonance (late game) | — | ⏳ |
| Temporal Rewind (optional) | — | ⏳ |
| Wrist watch device | Glowing cyan cylinder + point light on Aaron's left wrist; HUD Time Core ring | ✅ |

## 8. Character Switching System
| Rule | Implementation | Status |
|---|---|---|
| Max 3 switches per level | `SWITCH_RULES.maxSwitchesPerLevel` + HUD counter | ✅ rule |
| Only at checkpoints | `checkpointOnly`; select overlay only opens at waystones | ✅ rule |
| Keep puzzle progress | Level state lives in `LevelRuntime`, not the character | ✅ by design |
| Locked characters not selectable | Lock icons + unlock level text in select cards | ✅ |
| Aaron completes all mandatory levels | Design constraint; asserted for Forest Gate by test | ✅ |

## 9. Gameplay Loop
Explore → Use abilities → Solve puzzles → Reach checkpoint → Unlock lore/rewards.
Implemented for one loop in Forest Gate (lore/reward step ⏳ M2 collectibles).

## 10. Key Features
| Feature | Status |
|---|---|
| Cinematic story & cutscenes | ⏳ M3 |
| 20 handcrafted levels | 1 prototype level ✅ / 19 ⏳ |
| Time manipulation gameplay | ✅ Time Shift |
| 4 unique playable characters | 🟡 |
| Environment-based puzzles | ✅ 1 |
| Exploration & hidden secrets | ⏳ |
| Lore collectibles & memories | ✅ M2 (relic + memory fragments, lore card) |
| Boss fights | ⏳ |
| Mobile & desktop support | ✅ touch, keyboard, gamepad |
| Progress save ("DataStore") | 🔁 IndexedDB save ✅ |
| Optimised performance (mobile) | ✅ presets, adaptive quality (no physical device test yet) |

## 11. 8 Chapters & 20 Levels (strip)
Chapter bullets ("Discover the Time Core, Learn core mechanics, Recruit Aerin (L3)", …) are copied
into `config/levels.ts` chapter goals and `LEVEL_DESIGN.md`. Recruitment points are fixed:
Aerin L3, Kael L6, Nyra L10 (asserted in `tests/spec.test.ts`).

## 12. Enemies & Bosses
Time Wraith (common), Chronari Drone (ranged), Fracture Beast (elite), Temporal Sentinel (heavy);
Bosses: ✅ The Warden (ch.4, Level 11), Echo Guardian (ch.5), The Collapsed Core (ch.7), The Keeper (ch.8).
→ `GAME_DESIGN.md` §Enemies. Status ⏳ (no combat in Milestone 1).

## 13. Gameplay Visual References (in-game style)
| Tile | Implementation | Status |
|---|---|---|
| Exploration (cinematic 2.5D) | Side camera with lead/damping, layered forest depth, ForgeGUI-painted far backdrop per era, god rays, particles | ✅ |
| Time Shift (Present ↔ Past) | Era colour grade (teal mist ↔ golden age), ring flash, echo holograms | ✅ |
| Echo Sight (hidden clues) | Pale violet-blue `#a9b8ff` glyphs, ghost steps, the priestess's echo; world desaturates | ✅ |
| Nature Manipulation (Aerin) | Green vine pods grow into root bridges/steps; green burst | ✅ |
| Temporal Control (Kael, slow platforms) | Violet field sphere + ring; held stones glow violet; lift slows | ✅ |
| Technology Manipulation (Nyra) | Brass generator gear spins, lamp turns green, amber sparks, gate opens | ✅ |
| Puzzle example (multi-step) | Forest Gate 3-shift puzzle | ✅ |
| Boss fight preview (The Keeper) | — | ⏳ |

## 14. UI / Interface Design
| Element | Implementation | Status |
|---|---|---|
| Portrait + name + level chip (top-left) | HUD card with painted SVG portrait of the active character, ability chips | ✅ |
| "E Interact" prompt | Interact action bound (E / touch E) | 🟡 no interactables yet |
| Main menu (New Game / Continue / Settings / Credits) | ✅ |
| Character Select with locks | ✅ |
| Settings: Music, SFX, Graphics, Camera Sensitivity, Controls | ✅ (+ touch controls, reduce motion) |
| Navy panels, gold frames, cyan accents | `ui/styles.css` design tokens | ✅ |

## 15. Collectibles & Progression
Chronari Relics, Memory Fragments, Data Logs, Time Shards (upgrade Time Core), Hidden Rooms,
Achievement Badges → `GAMEPLAY_SYSTEMS.md` §Collectibles. Save schema reserves `collectibles`. ⏳ M2.

## 16. Technical Architecture (Roblox panel)
🔁 Mapped to web modules in `TECHNICAL_ARCHITECTURE.md`:
ReplicatedStorage/Shared → `src/config`, `src/core`; ServerScriptService services → `src/save`, `src/levels`;
StarterPlayer client scripts → `src/input`, `src/player`, `src/camera`; StarterGui → `src/ui`;
Workspace → `src/environments` + level data; "Secure & validated" → `sanitizeSave` + tests.

## 17. Control Scheme (multi-platform)
| Action | PC | Mobile | Controller | Status |
|---|---|---|---|---|
| Move | A/D, ←/→ | virtual stick | left stick / d-pad | ✅ |
| Jump | Space | ▲ button | A / Cross | ✅ |
| Interact | E | E button | X / Square | 🟡 bound |
| Ability | Q | ✦ button | Y / Triangle | ✅ Echo Sight |
| Time Shift | T / Left Shift | ⟲ button | RB | ✅ |
| Switch character | C | 👥 | LB | ✅ UI |
| Menu | Esc / P | ❚❚ | Start | ✅ |

## 18. Game Systems (detail list)
Movement ✅ · Time ✅ · Character 🟡 · Puzzle ✅ · Checkpoint ✅ · Save ✅ · Audio 🟡 (synth placeholders) ·
Camera ✅ · Dialogue ⏳ · Effects ✅ · Level ✅ (data-driven) · Checkpoint system ✅.

## 19. Development Roadmap
1 Foundation ✅ · 2 Time Core ✅ · 3 Characters ⏳ · 4 Chapter 1 🟡 ·
5–6 Chapters 2–8 ⏳ · 7 Polish & optimise 🟡 (realism pass done) · 8 QA & release ⏳.

## 20. Ending & Replayability
Multiple endings (choice-based), keep unlocks, New Game+, 100% completion, secret challenges → ⏳ (design in `GAME_DESIGN.md`).

## Visual fidelity notes (realism pass, Milestone 1.5)
The reference art is *cinematic, painterly 3D*. The realism pass pushes rendering toward physically-based
cinematic realism while keeping that identity: procedural PBR surfaces, image-based lighting,
soft shadows, GTAO, HDR bloom, film grade, wind-animated grass. **Character models remain procedural
placeholders**; matching the reference faces/hair requires authored, rigged GLB models (see
`REFERENCE_ASSET_CHECKLIST.md`).
