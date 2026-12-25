# Gameplay Systems

## Movement (`src/player/movement.ts`, `Player.ts`, `config/physics.ts`)
Fixed 60 Hz step. Run 6.2 m/s with acceleration/deceleration, gravity −30 (stronger when falling),
jump velocity 11.2, variable jump height (release cuts), coyote time 0.12 s, jump buffer 0.14 s.
Rapier kinematic character controller (autostep 0.28, snap-to-ground 0.25, slopes 50°/60°).
Ground is ignored while moving upward (fix for false "grounded" at ledge edges).

## Time Shift (`src/time/`)
`TimeState`: era, 0.9 s cooldown, transition progress, readiness for HUD.
`TemporalObject`: per-object presence; fades/scales in, toggles collider, shows a cyan wireframe echo
of the absent-era version. `LevelRuntime.checkShiftSafety` vetoes shifts that would trap the player.
Feedback: colour grade lerp (sky, fog, sun, IBL, foliage, post grade), ring/flash/vignette, SFX, core pulse.

## Echo Sight (`src/time/EchoSight.ts`, `src/levels/Mechanisms.ts`)
Pure state machine: `locked → ready → active (8 s) → recharging (2.5 s) → ready`; pressing again while
active ends it early. `strength` eases 0→1 (0.35 s) and 1→0 (0.5 s) so visuals fade.
Unlocked by touching the Chronari mural (story flag `echo-sight-awakened`).
While active: echo symbols, the priestess's ghost replay, hidden path platforms and echo-only memory
fragments appear. Path colliders switch on only while active and only when they do not overlap Aaron
(same safety rule as Time Shift). Visuals: PostFX `uEcho` (cool desaturation that keeps bright echoes),
DOM overlay (violet vignette, drifting scan lines, opening pulse), HUD meter, touch ✦ state, SFX.
Colour identity: pale violet-blue `#a9b8ff`, distinct from Time Shift cyan.

## Interactables & puzzles (`src/levels/Mechanisms.ts`, `src/puzzles/SequencePuzzle.ts`)
Data-driven `interactables` (mural, glyph stones), `puzzles`, `doors`, `echoes`, `collectibles`.
E / touch E uses the nearest interactable (prompt shows its name). `SequencePuzzle`: lighting stones in
the wrong order resets progress (stones flash red); a solved puzzle opens its door (collider off at once,
slab sinks). A `worksIn` stone only answers in its era (cracked/dormant otherwise). Partial progress
resets on respawn; solved puzzles and used murals are saved per level (`levelState`).

## Light beams (`src/puzzles/LightBeam.ts`, `src/levels/Beams.ts`)
A lamp (`beams`) shines in one direction. A `prism` interactable sends the light the way its golden tip points and turns
one step per press; fixed `mirrors` do the same but cannot be turned. Solid things and crystal stop the light, and era-only
crystal stops it only in its era. A lamp may burn in one era only.
- When the light reaches its receiver, the beam is **charged** and stays so: it can open a door, or switch on a bridge of
  hard light. A door with several beams waits for all of them.
- A prism whose beams are all charged is settled and cannot be turned any more, so a solved puzzle cannot be undone.
- Charged beams and prism directions are saved with the level. Echo Sight shows the path the light once took.

## Objectives
Data-driven: checkpoints/objective triggers, interactables and puzzles carry an `objective` index.
Continue resumes at the furthest objective implied by the checkpoint and the saved puzzle state.

## Checkpoints & respawn
Waystones with crystals; saving stores level, checkpoint id and era. Respawn restores the era.

## Character switching (`src/characters/CharacterRoster.ts`)
- Select overlay (C / 👥 / LB, keys 1–4) opens only within 2.2 m of an **activated** waystone; elsewhere a
  toast explains why. Locked characters are shown with the level they join in.
- Max 3 switches per level (HUD objective panel shows the count); switching back to Aaron is free and
  always allowed. Switching ends Echo Sight / Kael's field, keeps all puzzle progress.
- Recruitment: `recruit` interactables; `recruitmentProblem()` refuses a character before their level
  (L3/L6/L10) unless the level is a preview. Campaign recruits are saved in `unlockedCharacters`.

## Companion abilities (`src/levels/Mechanisms.ts`, `src/levels/Platforms.ts`)
- **Vine seeds** (Aerin): `grows` boxes become solid only once the player is clear of them.
- **Generators** (Nyra): `opens` a door (mechanical style; lamp turns green).
- **Unstable stones**: cycle solid/fading (period 2.6 s, 1.5 s solid, warning flicker); `stableIn: 'past'`
  makes them whole in the Past. Kael's field keeps them solid while inside its radius.
- **Movers / lifts**: platforms that carry the rider; they wait instead of crushing the player;
  Kael's field slows them to 25 %. Since Milestone 4 they are *fixed* Rapier bodies teleported each step
  (`addMovingBox`): Rapier's character controller stalled on top of a kinematic body (a 6 m/s walk
  stopped after 0.6 m, measured), so Aaron could ride but not walk along a platform.
- **Plant mechanism**: a vine seed with `opens` also opens a root-bound door when Aerin grows it.
- **Time Core altar** (`timeCore` interactable): Aaron takes the Core; others are told it is his.
- Every companion-gated route also has an Aaron route (spec §8).

## Save (`src/save/`)
IndexedDB with versioned schema and `sanitizeSave` (rejects/repairs bad data), memory fallback.
Stores settings, checkpoint, story flags, unlocked characters, collectibles (`<level>:<id>`), and per-level
mechanism state (`levelState`: used murals, solved puzzles). New Game resets progress but keeps settings.

## Input (`src/input/`)
Unified action map from keyboard, gamepad (deadzone 0.25) and touch (virtual stick + buttons).

## Camera (`src/camera/SideViewCamera.ts`)
Side follow with look-ahead, vertical damping, bounds, shake, portrait FOV widening, sensitivity setting.

## Rendering / graphics quality (`config/graphics.ts`)
| | Low | Medium | High |
|---|---|---|---|
| Pixel ratio cap | 1 | 1.5 | 2 |
| Shadows | off | 1024 soft | 2048 soft |
| Procedural PBR textures | 256 px | 512 px | 512 px |
| Image-based lighting | ✓ | ✓ | ✓ |
| Grass blades / m² | 2 | 7 | 16 |
| Post FX (HDR, bloom, grade) | – | ✓ | ✓ |
| GTAO ambient occlusion | – | – | ✓ |
| MSAA | – | 2× | 4× |
Auto-detect: touch + small screen/≤4 cores → low; touch → medium; desktop → high.
Adaptive: sustained < 28 fps drops AO, then bloom, then resolution (down to 0.75×).
`?quality=low|medium|high` URL override; `?noadapt` disables adaptation (testing).

## Collectibles, hidden places, achievements (spec §13)
✅ **Memory Fragments**, **Chronari Relics**, **Data Logs** (tablet with script lines) and **Time Shards**
(crystal cluster): lore card on pickup with a per-kind heading, HUD counter, level-complete stats, saved
permanently as `<levelId>:<id>`; each new shard adds to `timeShards`. Era-specific (`presence`) and
Echo-only (`echoOnly`) placement supported.
✅ **Hidden places** (`secret` triggers): toast + lore card the first time, saved as `<levelId>:secret:<id>`.
✅ **Achievement badges** (`progression/achievements.ts`), earned only from save data: Time Core Bearer,
Echo Seer, Friend of the Forest, The Forest Remembers (Chapter 1), Pathfinder (all Chapter 1 hidden places),
Chronari Archivist (every Chapter 1 find). Shown as toasts; there is no badge gallery screen yet.
Nothing mandatory depends on collectibles (§13.4).

## Campaign progression (`src/progression/Progression.ts`, `src/levels/campaign.ts`)
- Built levels: 1–4 (Chapter 1). Level n unlocks when n−1 is completed (`completedLevels`).
- **New Game** resets progress (settings kept) and starts Level 1. **Continue** resumes the saved checkpoint
  in any level, else the next unlocked level. **Chapters** shows all 8 chapters / 50 levels; unbuilt levels
  are labelled "In development" and cannot be started. A locked level explains what unlocks it.
- One level per page: changing level navigates to `?level=N` with a one-shot `sessionStorage` autostart
  (`timefold:autostart`), so Next Level / Continue / level select start play straight after loading.
- **Time Core**: Level 1 starts without it (T refused, HUD core greyed, no gem on Aaron's wrist) until the
  altar; flag `time-core-found`. **Echo Sight**: learned at the Level 2 mural; Levels 3+ start with it.
- Level complete: saves the level, awards badges, shows finds per kind, the level's outro or the chapter
  ending, and **Next Level** when the next level is built.

## Past Self, stars and ranks (`src/time/PastSelf.ts`, `src/progression/missions.ts`, `src/effects/PastSelfView.ts`)
- `RunRecorder` samples position, facing, era, character and ground contact ten times a second of level time; runs over 30 minutes are
  not remembered. Only **whole** runs count: started from the level's beginning, not resumed from a waystone.
- A run is stored under its own key `run:<levelId>` in the same IndexedDB store, only when it is a new best time. New Game removes it.
- `PastSelf.lead(time, x)` compares the furthest point reached so far with when the past self first got that far.
- `finishRun` judges the stars and updates `save.records[levelId] = { best, stars }`. Earned stars are never taken away.
  Outrun yourself needs an earlier run, so it can be earned from the second run on.
- Setting `pastSelf` (default on). The website mirrors the rules in `website/src/data/missions.ts`; a test keeps them equal.
