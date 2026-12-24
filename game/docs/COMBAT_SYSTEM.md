# Combat System

Milestones 1–3 of the Enemy, Combat & Boss system. Combat is **light, and from Level 3 it holds the road** (seals, below): TIMEFOLD stays a
puzzle-platformer, and fights add tension without becoming the main activity.

## Modules

| Folder / file | Role |
|---|---|
| `src/enemies/EnemyConfig.ts` | Stat types; one config per enemy; `MIN_TELEGRAPH = 0.5 s` |
| `src/enemies/EnemyRegistry.ts` | Implemented vs planned enemies; tier bands; no enemies in L1–2 |
| `src/enemies/EnemyStateMachine.ts` | 9 states, legal transition table |
| `src/enemies/EnemyHealth.ts` | HP with a short hit guard (one swing = one hit) |
| `src/enemies/EnemyAI.ts` | `Enemy`: per-state behaviour, ground-safe movement, hurt/attack boxes; behaviours `lunger`, `guard` (leash, steady wind-up), `phaser` (fade / reappear, Echo Sight reveal), `shielder` (crystal shell), `gunner` (hover, keep away, aim and lock) |
| `src/enemies/EnemySpawner.ts` | Delayed spawns with a 1.2 s warning; never within 6 m of the player |
| `src/enemies/EnemyManager.ts` | Pool, cap of 4 active enemies, attack token, cleanup |
| `src/enemies/EnemyCombat.ts` | Resolves enemy attacks against the player (one landing per attack) |
| `src/enemies/EnemyView.ts` | `BaseEnemyView` (shadow, reach strip, health bar, alert, opacity rules) and one view per enemy; pooled per kind |
| `src/combat/Bolts.ts` | Bolts in the air: straight flight at the locked aim, slowed by Kael's field, at most 4 |
| `src/enemies/ControlPostView.ts` | The control post of an encounter; `CombatManager.nearPost / usePost` hold its rules |
| `src/combat/CombatManager.ts` | Ties all of it together per level; returns events to `Game` |
| `src/combat/WeaponManager.ts` | One weapon per character (data), base attack timings |
| `src/combat/AttackSystem.ts` | Swing phases: windup → active → recover |
| `src/combat/DamageSystem.ts` | Player hitbox; `PlayerVitality` (5 pips, 1.1 s mercy after a hit) |
| `src/combat/AbilityCombat.ts` | How Time Shift and Kael's field affect enemies |
| `src/combat/EncounterManager.ts` | Encounter lifecycle and `validateEncounter` rules |
| `src/combat/BossManager.ts` | Boss list (data only) |
| `src/bosses/GuardianConfig.ts` | Guardian data: phases, attacks, arena, spear position, hints, lore |
| `src/bosses/Guardian.ts` | Guardian and spear state machine (pure logic); `validateGuardian` rules |
| `src/bosses/GuardianView.ts`, `TimeSpearView.ts` | Procedural statue, waves, ward and spear |
| `src/effects/CombatEffects.ts` | Swing arc, spawn-warning light columns (pooled) |
| `src/ui/CombatHUD.ts` | Vitality pips, encounter banner, hurt flash |
| `src/levels/data/encounters.ts` | Encounter definitions with their start hints (Levels 3, 4, 5 and 6) |

## Player side

- **Attack**: F or J on a keyboard, button B (index 1) on a gamepad, and a round blade button on touch screens.
  The button is shown only in levels that have encounters. Its ring fills as the attack becomes ready again.
- **Weapons**:
  - Aaron: Chrono Blade.
  - Aerin: Living Vine Staff (reach 1.8 m; everyone else has 1.55 m).
  - Kael: Temporal Twin Blades.
  - Nyra: Energy Gauntlets.
  - All four use the same base attack: windup 0.06 s, active 0.12 s, recover 0.24 s, 1 damage, no energy cost.
  - The weapon is drawn as an energy arc in the character's colour. No character has a weapon
    model or an attack animation yet.
- **Specials (planned, not implemented)**:
  - Aaron: Time Pulse, Temporal Guard, Time Strike.
  - Aerin: Vine Snare, Thorn Burst, Nature Shield.
  - Kael: Time Slash, Slow Field, Temporal Counter.
  - Nyra: Shock Pulse, Turret Module, Energy Barrier.
- **Vitality**:
  - 5 pips (the HUD panel sits under the portrait).
  - A hit costs 1 pip, knocks the player back, and gives 1.1 s of mercy (the model flickers).
  - Waystones refill vitality.
  - At 0 pips, the Time Core pulls the player back to the last waystone with full vitality. The fight's
    enemies vanish and the encounter re-arms. Nothing is lost and progress is not reset.
- Combat is **off** in Levels 1–2: there is no attack, no vitality panel, no button, and F does nothing.

## Guardian and Time Spear

`asleep → discover → reveal → approach → windup → strike → open → (shift between phases) → falling → fallen`;
the spear goes `sealed → free → claimed`.

- Reaching the spear discovers it: the camera frames both fighters, and the optional enemies withdraw. None start again until a new run.
- Walking out of the arena (past x 80) or falling resets the fight. The way back is never closed.
- When it falls, the dark bands leave the spear. Interacting with the spear completes the level (the normal goal is unused there).
- The win is saved in the run as the flag `guardian:<id>`, so Continue resumes with the spear free.
- It gives no Rubies and no farmable reward.

### Additions for the Warden (Milestone 6)
- `GuardianDef` now also describes `vents` (grates that light up, then blow steam), `posts` (gold posts in the arena), `look` and the
  fight's own `texts`; a phase can be `plated` (sealed until overloaded). The Stillwater Guardian uses none of these and is unchanged.
- **Overload**: E beside a gold post while the boss is within 3.4 m of it, or Nyra's Shock Pulse. After four attacks without one, the hatch opens anyway.
- **Bells and posts** share one prompt (`postPrompt`). A bell sets `distract()` on enemies with `keenEars`.
- **Echoes** (`decoys`) never touch the player and are not counted as enemies.
- **Fixed**: an enemy that had just appeared was not counted in the same step, so fights meant for one enemy at a time could start with two.

### Additions for the Echo Guardian (Milestone 8)
- Attack `recall` strikes at `marks`, the places of the last three slams; they are forgotten between phases.
- A phase with `echoes` puts the boss on one of `echoSpots` and false figures (`decoys`) on the others; `strikeBox` decides what a swing touches.
- A phase with `flinch` closes after that many strikes in one opening. The Warden and the Stillwater Guardian use none of these.

## Time Shift and abilities

- **Time Shift**: Shadowlings exist only in the Present. Shifting to the Past makes them dormant:
  frozen, see-through and harmless. This makes Time Shift a defensive tool, and lets players who
  struggle with combat simply avoid it. It also strips a Crystal Stalker's shell: that crystal does not exist in the Past.
- **Kael's field**: enemies and bolts inside the field run at 35 % speed.
- **Technology**: a control post switches off the machines of its encounter. Any character can use it; Nyra's own combat skills are Milestone 5.
- **Echo Sight**: while it is on, faded Echo Wisps stay visible and can be struck; a strike knocks
  them back into time.
- **Attack shapes**: a *lunge* hits in front (Shadowling); a *burst* hits both sides at once (Thorn
  Crawler, Echo Wisp). The reach strip on the ground shows which. A *bolt* (Chronari Drone) shows a line in the air instead.
- **Sounds** (synthesised, no files): `thornBurst` for a burst, `wispFade` / `wispReturn` for the
  wisp's phasing, in addition to the Milestone 1 combat sounds.

## Weapons and combat skills (Milestone 5)

| Character | Weapon | Skill (R / spark button) | Guard (G / shield button) | Held strike (hold F / blade button) |
|---|---|---|---|---|
| Aaron | Chrono Blade | Time Pulse, L4 | Temporal Guard, L5 | Time Strike, L7 |
| Aerin | Living Vine Staff | Vine Snare, L4 | Nature Shield, L5 | Thorn Burst, L7 |
| Kael | Temporal Twin Blades | Slow Field, L6 | Temporal Counter, L7 | Time Slash, L8 |
| Nyra | Energy Gauntlets | Shock Pulse, L10 | Energy Barrier, L11 | Turret Module, L12 |

- Data: `CombatSkills.ts`, `WeaponManager.ts`; behaviour: `SkillSystem.ts`; looks: `characters/WeaponModel.ts`, `effects/SkillEffects.ts`.
- Each is taught once, by one short hint, when the story reaches its level. Signature abilities (Q) are unchanged.
- Skills are paced by a cooldown; none costs energy. Nyra's cannot be used yet: she joins in Level 10, which is not built.
- **Upgrades** (`CombatUpgrades.ts`): seven, one from the first win of each level's teaching fight. They help every weapon,
  cost nothing, cannot be farmed and are never needed.
- The weapon models are built in code and their swings are driven by code, not by recorded animation.

## Seals

A required fight closes a wall of magenta light just past its arena (`DoorDef` style `seal`, id `seal:<encounter>`), in both ages.
Winning opens it. `Game.syncSeals` keeps the seals equal to the state of the fights, also after a reload. In the Past, where some
enemies do not exist, a hint at the seal says to shift back to the Present.

## Rules enforced in code (`validateEncounter`, tested)

- No encounters in Levels 1–2.
- Only implemented enemies, and only in levels their tier allows.
- Spawns must lie inside the arena and inside the level.
- `maxActive` is never above the global cap of 4.
- Rubies are never a reward before Level 12, and never for a mandatory encounter.
- One-time rewards are saved as `storyFlags["encounter:<id>"]`, so they cannot be farmed.
- An encounter can never block progress:
  - every seal opens for good when its fight is won, and a won fight stays won in the save;
  - every required fight is won in `tests/roads.test.ts` with strikes, steps and jumps only (no skills, no upgrades);
  - three falls make a fight gentler;
  - moving more than 8 m past the arena ends the fight, which re-arms later.

## Performance

The whole picture is in PERFORMANCE.md. For combat:

- The bodies of all enemies of a level are built behind the loading screen, never in a fight.
- The hero glows red when hurt instead of blinking in and out.
- Views and enemies are pooled.
- At most 4 enemies are active.
- Geometry is shared between all views of a kind; views are pooled per kind.
- Warning columns are pooled.
- The cap is enforced: a spawn over the cap is re-queued.
