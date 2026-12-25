# Encounter Design

## Principles

1. **Warn before every spawn**: a light column and a shimmer rise 1.2 s before the enemy appears,
   at least 6 m from the player and never on top of them.
2. **Telegraph every attack**: at least 0.5 s, readable by colour, shape and a reach strip on the ground.
3. **Few attackers at a time**: one in Level 3, two from Level 4 (attack tokens).
4. **Fights hold the road, bugs never do** (changed 2026-12-23 at the owner's request; fights used to be optional):
   - a seal closes the way until every enemy is beaten, and then stays open;
   - each road fight has a waystone in front of it;
   - three falls make the fight gentler;
   - walking away ends the fight (more than 8 m past the arena);
   - defeat returns the player to the waystone with no loss.
5. **Time is the answer**: every basic enemy has a time-based weakness or escape.
   - Shadowlings vanish in the Past.
   - Echo Sight reveals faded Echo Wisps.
   - Kael's temporal field slows every enemy.
6. **New behaviours, not bigger numbers**:
   - the Crawler teaches waiting for the opening;
   - the Wisp teaches tracking a moving target and using an ability.
7. **A hint for each encounter**: each encounter has its own short hint, with keyboard and touch wording.
8. **No farming**: a cleared encounter stays cleared (saved flag). One-time rewards are given once,
   and Rubies only from Level 12.

## Balance (Milestone 7, simulated player: strikes, steps and jumps only)

| Levels | Careful player | Player who never dodges |
|---|---|---|
| 3–7 | no falls, 4–13 s a fight | no falls, up to 3 hits |
| 8–13 | at most 1 fall, up to 38 s | up to 3 falls, then the fight turns gentler |

`tests/balance.test.ts` keeps it so: a careful player falls at most once in any fight and none lasts 50 s; Levels 8–11 hit harder than
3–6; dodging saves at least 40 % of the hits. The Iron Gate and Foundry Row were reordered so that a drone does not arrive last behind a crowd.
Levels 3–7 are easy for the simulated player; whether they are for a person is not known.

## All fights

| Level | Enemies in all | Fights (enemies) | Road |
|---|---|---|---|
| 1, 2 | 0 | none | 81 m, 92 m |
| 3 | 5 | Root Yard (2), The Old Road (3) | 96 m |
| 4 | 5 | Forest's Edge (2), The Bramble Road (3) | 109 m |
| 5 | 7 | Flooded Court (2), The Sunken Street (3), The Tide Gate (2) | 133 m |
| 6 | 8 and the guardian | Vault Exit (2), The Lower Hall (3), The Road to the Spear (3) | 141 m |
| 7 | 9 | Prism Road (3), The Glass Pass (3), The Caravan's End (3) | 160 m |
| 8 | 10 | Loading Hall (1), Loading Dock (1), The Crystal Yard (4), The Iron Gate (4) | 165 m |
| 9 | 11 | Something on the Trail (2), Tram Square (4), The Long Market (5) | 173 m |
| 10 | 12 | Three of the Same (2), Foundry Row (5), The Night Shift (5) | 190 m |
| 11 | 13 and the Warden | The Outer Yard (4), The Boiler Hall (4), The Last Guard (5) | 194 m |
| 12 | 14 | The Whispers (5), The Crystal Throat (4), The Lost Wagons (5) | 229 m |
| 13 | 15 and the echo of the Guardian | The Old Voices (5), The Deep Watch (5), The Last Chorus (5) | 236 m |

The road is the stretch added before each goal (`levels/road.ts`, `levels/data/roads.ts`; see LEVEL_DESIGN). Road fights give no
reward. The first fights of each level, described below, teach its new enemy and give that level's upgrade.
Enemies grow stronger with the level (ENEMY_BIBLE · Threat).

## Level 3 — Thornwood: *Shadows in the Root Yard* (`l3-root-yard`)

- **Where**: the clearing beyond the root door (x 63.6–79.4). It is entered after Aerin opens the door.
  The yard sits between the door and the sinkhole.
- **Trigger**: the player enters the yard in the **Present**. In the Past the yard stays quiet,
  so a player who crosses it in the Past simply skips the fight.
- **Waves**:
  - Shadowling 1 at x 73 (0.4 s after the trigger).
  - Shadowling 2 at x 78 (2.6 s after the trigger).
  - At most 2 are active.
- **Goal**: "Drive back the Shadowlings". The banner counts down the enemies left. When cleared:
  "Shadows in the Root Yard · cleared", a chime, and a saved flag.
- **Difficulty**: intro. 3 HP each, one damage per lunge, and 5 pips of vitality.
- **Reward**: none. It is the introduction to combat, and the Ruby rules forbid Rubies here.
- **Leaving**:
  - Going more than 8 m past the arena ends the fight quietly.
  - Defeat returns the player to the root-door waystone with full vitality, and the yard re-arms.
- **Teaching moments**:
  - The first wind-up happens in the open, so the reach strip is easy to read.
  - A hint appears when the encounter starts. It names the attack key, says that a magenta flare means a lunge is coming, and says that shifting to the Past is a way out.

Verified by `tests/thornwoodCombat.test.ts`: the real level, simulated, with the route walked
straight through the active fight to the goal. Also verified by `npm run smoke:combat`, which plays
the fight in Chromium with real key presses.

## Level 4 — The Heartwood: *Thorns at the Forest's Edge* (`l4-forest-edge`)

- **Where**: the last stretch of path past the edge waystone (x 100–115), before the goal at x 118.
- **Trigger**: x 99–103, in either era.
- **Spawns**: Thorn Crawlers at x 108 and x 113 (after 0.3 s and 0.9 s). Each guards its own stretch of path. At most 2 are active.
- **Difficulty**: intro. **Reward**: an upgrade. **Required**: it seals the way.
- **Lesson**: a slow enemy with a long wind-up that cannot be interrupted and a long recovery. Step out of the
  burst, then strike — or simply jump over them.

## Level 5 — The Drowned Causeway: *Echoes over the Flood* (`l5-flooded-court`)

- **Where**: the flooded court between the temporal chamber and the fallen colonnade (x 62.5–79.5).
- **Trigger**: x 64–71, in either era.
- **Spawns**: Echo Wisps at x 75 (after 0.4 s) and x 79 (after 3 s). At most 2 are active.
- **Difficulty**: intro. **Reward**: an upgrade. **Required**: it seals the way.
- **Lesson**: a target that fades out and reappears around you. Echo Sight (taught in Level 2) keeps it
  visible and lets you strike it while it is faded.

## Level 6 — The Stillwater Vault: *Guardians of the Stillwater* (`l6-vault-exit`)

- **Where**: beyond the vault door on the way out (x 80–92.5), after Kael has joined.
- **Trigger**: x 79.5–82.5, in either era.
- **Spawns**: a Thorn Crawler at x 88.5 (after 0.3 s) and an Echo Wisp at x 91.5 (after 1.6 s).
- **Difficulty**: standard. This is the first mixed group: two behaviours at once, up to two attackers at a time.
  Kael's field slows both. **Reward**: an upgrade. **Required**: it seals the way.

## Level 6 — finale: *The Stillwater Guardian* (`stillwater-guardian`, Milestone 3)

- **Where**: the last hall (arena x 85–99.2). The Time Spear stands at x 95, where the level's goal was.
- **Trigger**: x 90.5–99.5, either era.
- **Sequence**: reach the hall → the Time Spear is found, bound in dark bands → the statue beside it wakes →
  phase 1 teaches the pattern → phase 2 asks for Time Shift → phase 3 combines both → it falls → take the spear → level complete.
- **Required**, unlike the encounters above, because it is the level's ending. It can always be won (see ENEMY_BIBLE).
- **Reward**: the level's completion and one page of lore. No Rubies.
- **Which levels get one**: not every level needs a guardian. Levels 1–5 keep their normal goal.

Checked by `tests/guardian.test.ts` (simulated players beat it as Aaron, Kael and Aerin, with and without abilities) and `npm run smoke:guardian`.

All three encounters are checked by `tests/combatM2.test.ts`:

- validation;
- no puzzle mechanisms inside any arena;
- a simulation of the real level, in which the player runs from before the arena through the active fight to the goal.

`npm run smoke:combat2` plays all three in Chromium with real key presses.

## Level 7 — The Prism Road: *Shadows on the Prism Road* (`l7-open-road`)

- **Where**: the open road after the hanging stones (arena x 73–88). No puzzle mechanism is inside it.
- **Enemies**: Shadowling, Thorn Crawler and Echo Wisp. At most two are out at once; the third comes when one falls.
- **Idea**: everything learned so far, together. A Time Shift removes only the Shadowling.
- **Reward**: an upgrade. **Required**: it seals the way.

`maxActive` is now enforced per encounter. Before Level 7 it was only declared: no earlier fight had more enemies than its limit.

## Level 8 — The Stillpoint: the loading hall (Milestone 4)

The hall lies behind the last door (x 106–141), after every puzzle of the level. Two fights that seal the way, one new enemy each,
with a waystone before each one. The first fight ends before the second can begin.

| Fight | Arena | Trigger | Enemy | Idea |
|---|---|---|---|---|
| *The Thing in the Crystal* (`l8-loading-hall`) | x 107.5–121.5 | x 109.5–112.5 | Crystal Stalker | A shell that turns strikes aside |
| *The Last Guard* (`l8-loading-dock`) | x 124.5–138.5 | x 125.5–128.5 | Chronari Drone | Attacks from a distance; a control post at x 130.5 switches it off |

- **Reward**: an upgrade. **Required**: it seals the way.
- **Leave distance** is 3 m here (8 m elsewhere), so the two fights never overlap.
- **Control posts** belong to an encounter (`post` in `encounters.ts`). They only work during its fight and are not puzzle mechanisms.

Checked by `tests/combatM4.test.ts` and `npm run smoke:advanced`.

## Level 9 — The Street of Gears: *Something on the Trail* (`l9-bell-corner`, Milestone 6)

Two Rift Hounds, one at a time, at a corner with a street bell. The first hint names the bell. Ringing it draws the hound away and shows
its back. The bell is used again in Tram Square and The Long Market.

## Level 10 — The Engineer's Workshop: *Three of the Same* (`l10-assembly-hall`, Milestone 6)

Two Memory Phantoms, one at a time. Echo Sight, learned in Level 2, shows which of the three is real. Nyra joins right after this fight, so
her Shock Pulse is there for the drones of Foundry Row.

## Level 11 — finale: *The Warden* (`warden`, Milestone 6)

- **Arena**: 18 m of flat floor with seven grates and two gold posts; the Time Spear stands inside it. A waystone stands before it.
- **Start**: reaching the hall shows the spear, then the Warden, and the camera frames both fighters. The readout at the top
  names it, its phase, and STRIKE, DODGE or SEALED.
- **Losing**: falling or leaving starts the fight again from phase 1; the way back is never closed.
- **Winning** frees the spear. Taking it ends the level and the chapter. The win is saved, so Continue does not repeat the fight.
- The phases are described in ENEMY_BIBLE.

Checked by `tests/abandonedCity.test.ts`, `tests/combatM6.test.ts` (simulated players win with the posts, with Nyra's pulse, and by
patience alone) and `npm run smoke:city` (real key presses).

## Level 13 — finale: *Echo of the Guardian* (`echo-guardian`); the real one is in Level 19 (`echo-guardian-true`)

- **Arena**: 18 m of flat floor at the bottom of the well, a waystone before it, the third Time Spear inside.
- Start, losing and winning work as for the Warden. The phases are described in ENEMY_BIBLE.
- **Its core closes after two strikes** (`flinch`). Without that a simulated player beat it in 25 seconds and never saw half of its ideas.
- The Deep Watch was reordered: a drone, a stalker and a hound together made a careful player fall three times.

Checked by `tests/echoCaverns.test.ts` (simulated players win with and without Echo Sight) and `npm run smoke:caverns` (real key presses).

## Next encounters (planned)

| Level | Idea | Needs |
|---|---|---|
| 14–15 | Mixed groups of the advanced enemies | Temporal Peaks, Levels 14 and 15 |
| 16+ | Four elite enemies | Levels 16 and later (owner's decision, 2026-12-24) |
