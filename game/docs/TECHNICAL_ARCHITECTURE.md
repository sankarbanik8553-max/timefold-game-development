# Technical Architecture

## Stack
TypeScript (strict) · Three.js 0.187 · Vite 8 · Rapier 3D (compat/WASM) 0.21 · Vitest · IndexedDB ·
HTML/CSS UI · Capacitor (Android, not yet initialised in this repo — see PUBLISHING_GUIDE).
GLTF/GLB loading is planned for authored assets (none shipped yet).

## Layout
```
index.html            loading screen, rotate hint, fullscreen button
src/main.ts           boot, WebGL check, fatal error display
src/core/             Game (state machine, loop, orchestration), EventBus
src/config/           characters, abilities, levels (8 chapters/20 levels), controls, physics, graphics presets
src/input/            InputManager + Keyboard / Gamepad / Touch sources
src/player/           pure movement model + Rapier kinematic Player
src/characters/       AaronModel (procedural placeholder)
src/camera/           SideViewCamera
src/physics/          Rapier world wrapper, rect helpers
src/time/             TimeState, TemporalObject
src/levels/           LevelData types, LevelRuntime, data/forestGatePrototype
src/environments/     AncientForest (sky, IBL, trees, grass, particles), props (blocks/decor),
                      materials, realism (procedural PBR textures, world UVs, canopy/trunk geometry)
src/effects/          TimeShiftEffect (DOM FX), PostFX (composer: GTAO, bloom, grade)
src/audio/            AudioSystem (WebAudio synth placeholders)
src/save/             SaveData schema + sanitize, SaveSystem (IndexedDB / memory)
src/ui/               UI (HUD, menus, settings, character select) + styles.css
src/{bosses,collectibles,dialogue,enemies,progression,puzzles,settings,utils}/  reserved (empty)
tests/                Vitest: movement, time, save, spec invariants, input, headless Forest Gate traversal
scripts/              smoke-test.mjs (Playwright E2E), package-itch.mjs
```

## Frame loop
`requestAnimationFrame` → accumulate dt → up to 5 fixed 1/60 s steps (input poll → player → triggers) →
render interpolation → era visuals → environment/UI update → camera → render (PostFX composer or direct).

## Rendering pipeline
- Renderer: sRGB output, ACES filmic tone mapping, PCF shadows with radius softening.
- Lighting: directional sun (shadow frustum follows Aaron), hemisphere fill, **PMREM image-based lighting**
  baked from the procedural sky for each era (swapped at the shift midpoint).
- Materials: shared `MeshStandardMaterial`s upgraded at load with procedural albedo/normal/roughness maps
  generated from tileable fractal noise (`realism.ts`); world-space planar UVs baked per block so texel
  density is constant. Aaron uses `MeshPhysicalMaterial` (sheen/clearcoat).
- Vegetation: instanced trunks/canopies/ferns; one-draw-call instanced grass with vertex-shader wind.
- Post (medium/high): HalfFloat MSAA target → (high) GTAO with light shafts/particles/grass/sky excluded →
  UnrealBloom → cinematic grade (saturation, split-tone, vignette, lens fringe, grain) → OutputPass.
- Mobile safety: presets, auto-detect, adaptive degradation (AO → bloom → resolution).

## Mapping from the reference sheet's Roblox architecture
| Roblox | Here |
|---|---|
| ReplicatedStorage/Shared (config, types, modules) | `src/config`, `src/core`, `src/time` |
| ServerScriptService services (PlayerData, Progression) | `src/save`, `src/levels` |
| Security/validation | `sanitizeSave`, physics-authoritative movement, tests |
| StarterPlayerScripts | `src/input`, `src/player`, `src/camera` |
| StarterGui | `src/ui` |
| Workspace / ServerStorage | `src/environments`, `src/levels/data`, `public/` |
| DataStore | IndexedDB |

## Known technical debt
- JS bundle 5.0 MB (1.85 MB gzip), mostly Rapier's inlined WASM. Plan: load Rapier's non-compat build
  with the `.wasm` as a separate fetched asset; code-split post-processing.
- Rapier 0.21 lacks a standalone scene-query update, so shift safety uses rectangle overlap.
