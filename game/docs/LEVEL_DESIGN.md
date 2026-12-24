# Level Design

## Roads (2026-12-23)

Every level ends with a long road between its last puzzle and its goal, longer in each level (81 m in Level 1, 194 m in Level 11).
`src/levels/data/roads.ts` lists the pieces; `src/levels/road.ts` cuts the level open on flat ground, moves what lies beyond
further out and lays them. The puzzles before the cut are untouched. **Goal positions below are those before the road was laid.**

- Pieces: gap, stepping stones, moving slab, climb, a bridge that stands in one age only, and fight courts (from Level 3).
- Aaron can cross all of them alone. A waystone stands before every fight, bridge and moving slab.
- Best times and Past Self runs from before the change are dropped (`ROUTE` in `SaveData.ts`); stars and progress are kept.
- `tests/roads.test.ts` crosses every road and wins every fight with the real physics.

## Rules
- Levels are data (`src/levels/data/*.ts`, types in `LevelData.ts`): blocks (with optional `presence`
  'present' | 'past'), decor, triggers (checkpoint / goal / hint / objective, optionally era-specific),
  interactables, puzzles, doors, echoes (symbol / path / ghost), collectibles, spawn, bounds.
- No guessing (§14): every puzzle answer is shown in the level (Echo Sight clues), and every optional
  collectible sits within 2 m of a standable surface (tested).
- Gameplay plane is z = 0; art extends behind and in front.
- Every mandatory route must be completable by Aaron alone; verified by headless traversal tests.
- A Time Shift must never place a solid object inside the player (safety check + test).

## Level list (20)
| # | Chapter | Status |
|---|---|---|
| 1 | Ancient Forest | ✅ The Waking Grove (Milestone 4) |
| 2 | Ancient Forest | ✅ The Forest Gate (Milestones 1–2, renumbered and extended in M4) |
| 3 | Ancient Forest | ✅ The Thornwood (Milestone 4) — Aerin recruited |
| 4 | Ancient Forest | ✅ The Heartwood (Milestone 4) — chapter finale |
| 5–6 | Sunken Ruins | ✅ The Drowned Causeway, The Stillwater Vault (Milestone 5a) — Kael recruited |
| 7–8 | Crystal Canyons | ✅ The Prism Road, The Stillpoint — chapter finale |
| 9–11 | Abandoned City | ✅ The Street of Gears, The Engineer's Workshop (Nyra recruited), The Warden's Works — chapter finale, first boss |
| 12–13 | Echo Caverns | ✅ The Answering Dark (first Rubies), The Memory Well — chapter finale, second boss |
| 14–15 | Temporal Peaks | ⏳ |
| 16–18 | Time Lab | ⏳ |
| 19–20 | Final Timeline | ⏳ |

## Chapter 1 — The Ancient Forest (Milestone 4)
Levels are registered in `src/levels/campaign.ts`. Level n unlocks when Level n−1 is completed. Every
mandatory route is proven by a continuous headless Rapier run with Aaron alone (`tests/<level>.test.ts`).
Each level has at least one hidden place (a `secret` trigger) and the chapter holds all four collectible
kinds (memory, relic, data log, Time Shard). Exact coordinates are in each level file's header comment.

### Level 1 · The Waking Grove (`wakingGrove.ts`, x −5…97) — 3 Time Shifts
Aaron starts **without** the Time Core: T is refused with a hint, the HUD core is greyed out and his wrist
shows only the empty band.
1. **Clearing** — movement on ruin hops; checkpoints `cp-start`, `cp-altar`.
2. **Altar (x 26)** — take the Time Core (E / hand button). Lore card + "Press T" hint; flag `time-core-found`.
3. **Rockfall (x 31.2)** — a 6 m rockfall seals the passage in the Present. **Shift → Past**: the archway stands.
4. **Sunken hollow (x 38–46)** — 8 m wide, open in the Past. **Shift → Present**: the great tree has fallen across it.
5. **Oak roots (x 52–55)** — in the Present the roots have heaved stones into steps up the 3.6 m cliff.
6. **Broken walkway (x 64–70)** — **Shift → Past**: the Chronari walkway is whole. Goal at x 90 (overlook).
Optional: the **Root Cellar** (hidden room under the cliff slab, entrance open only in the Past) with the
Seed Jar relic; data log at the altar; Time Shard by the root steps; one memory that needs Echo Sight
(learned in Level 2 — a reason to come back).

### Level 2 · The Forest Gate (`forestGatePrototype.ts`)
The Milestone 1–2 level (described below), now Level 2: Aaron arrives with the Time Core and learns
**Echo Sight** at the mural. M4 added a data log in the clearing (x 36.4), a Time Shard on the second
echo step and the **Watcher's Ledge** hidden place at the top of the echo path. Its id stays
`proto-forest-gate` so existing saves keep their checkpoint and pickups.

### Level 3 · The Thornwood (`thornwood.ts`, x −5…101)
1. **Grove gate (x 26)** — the key-stone (x 20) is cracked in the Present: **Shift → Past**, touch it, the
   door sinks; the thorn wall (x 27.6) has not grown yet in the Past.
2. **Aerin's grove (x 37)** — talk to Aerin: she joins (saved in `unlockedCharacters`). Waystone x 41.
3. **Bramble gap (x 46–53)** — Aerin grows a root bridge from the seed pod (x 44.6). Aaron: Echo Sight shows
   two stepping stones (widened to 3.2 m / 3.0 m so a natural running jump lands on them).
4. **Root-bound door (x 62)** — Aerin's roots heave it open (the *plant mechanism*: a seed whose `opens`
   names a door). Aaron: Chronari stairs in the Past climb over it.
5. **Sinkhole (x 80–86)** — the fallen log bridge exists only in the Present. Goal x 96.
Optional: Aerin-only canopy vines to **Aerin's Old Nest** (hidden place, relic + data log), a Time Shard
on the Past stairs, an Echo Sight memory in the grove.

### Level 4 · The Heartwood (`heartwood.ts`, x −5…126) — chapter finale
No boss (the first boss, the Warden, is Chapter 4, spec §12). The major encounter is environmental.
1. **Sun root (x 25)** on a raised rock (top 4.0). Aaron: adjacent Past stairs (x 17, 18.8). Aerin: vine steps.
2. **Moon root (x 44)** across a pit (x 32–40): the fallen log bridges it in the Present; the moon stone only
   answers in the Past.
3. **Star root (x 56)** behind a root-bound door (x 50). Aaron: Echo Sight steps over it. Aerin: open it.
   Echo Sight shows 1/2/3 marks; waking Sun → Moon → Star opens the Heartwood door (x 60).
4. **The heart (x 66)** — mural vision of the Chrono Engine and a Chronari who wanted time to stand still.
5. **The Fracture Rift (x 74–95)** — anomaly stones flicker in the Present and are whole in the Past → a
   Chronari ward (Past only, x 83.6) bars the far side → **Shift → Present** → ride the drifting platform
   (x 85.3 → 90.5) → a wall of Fracture crystal (Present only, x 94.8) → **Shift → Past** → the forest's edge.
   The rift hint shakes the camera (off with Reduce Motion).
Optional: the **Sunroot Hollow** (hidden place inside the rock, Past entrance) with the Pilgrim's Ring relic,
a data log in the heart chamber, a Time Shard at the rift's far edge (x 92.6), two Echo Sight memories.
Completing Level 4 shows the chapter ending and awards "The Forest Remembers".

## Level 2 detail: The Forest Gate (`forestGatePrototype.ts`)
Bounds x −5…106. Intended solution uses **5 Time Shifts** and Echo Sight:

1. **Meadow (x 0–22)** — movement tutorial, ruin steps (jump practice). Checkpoint `cp-start`.
2. **Chasm (x 22–30)** — Present: broken bridge stubs, 5.8 m gap (> 4.2 m max jump). Hint: shift.
   Checkpoint `cp-chasm` before the gap. **Shift 1 → Past**: the intact Chronari bridge appears.
3. **Gate (x 42)** — Past: sealed gate (5.5 m wall) blocks. Checkpoint `cp-clearing`.
   **Shift 2 → Present**: the gate has collapsed into low rubble you can step over.
4. **Cliff (x 54)** — Present: 3.6 m cliff, too high. **Shift 3 → Past** beside the stairs: Chronari
   stairs exist. (Shifting while standing where a stair would appear is refused.) Checkpoint `cp-shrine`.
5. **Echo Gate (x 60–106)** — Milestone 2's first complete puzzle:
   - **Mural (x 63)** — touching it awakens Echo Sight (lore card).
   - **Hidden steps (x 61–70)** — only with Echo Sight: three ghost steps to a ledge with a memory fragment
     (optional; a run of jumps fits inside one 8 s Echo Sight).
   - **Ancient tree (x 71.4, Past only)** — too tall to jump, even from the echo ledge. **Shift 4 → Present**:
     it has fallen into a log you walk past.
   - **Glyph stones Sun (75), Moon (80), Star (85)** — Echo Sight shows a mark count above each (★•, ☀••, ☾•••)
     and the priestess's echo walking Star → Sun → Moon. The Moon stone is cracked in the Present.
     **Shift 5 → Past** at the Moon stone; the third stone opens the **shrine door (x 90)**.
     A wrong order resets the stones.
   - **Time Shrine (x 100)** — goal. One more echo-only memory fragment lies behind the door.
   Collectibles: Sun Disc relic (Past, on the bridge), 3 memory fragments (Echo Sight).

Falling below y −14 respawns at the last checkpoint in that checkpoint's era.

## Waystone Trials (preview, `?level=trials`) — Milestone 3
Labelled preview level (number 0): companions are lent for the session; nothing is saved. Each section
offers a companion route **and** an Aaron route.
1. **Trailhead (x 0–20)** — Aerin joins (x 6.5). Seed *canopy* (x 13.8) grows steps to a relic; seed *bridge*
   (x 19.4) grows a root bridge over the gap. Aaron: the gap's Past bridge (Time Shift).
2. **Temporal Rift (x 35–55)** — Kael joins (x 31). A causeway of four unstable stones flickers in the
   Present. Kael: hold them with the field and walk across. Aaron: Shift to the Past, where they are whole.
3. **Chrono Lift (x 56–62)** — a 6 m lift in a well; ride it to the Lift Key relic (Kael slows it).
4. **Works (x 63–84)** — Nyra joins (x 63.5). Generator (x 73.5) opens the mechanical works gate (x 79).
   Aaron: Echo Sight reveals three steps over the gate (memory fragment on top).
5. **Sanctum → Time Shrine (x 84–92)** — goal. Checkpoints: start, grove 11, rift 35, works 66, sanctum 84.

## Chapter 2 · The Sunken Ruins (Milestone 5a) — environment `sunkenRuins`
Water stands high in the Present and drains in the Past, so the Past usually opens the way.

### Level 5 · The Drowned Causeway (`drownedCauseway.ts`, x −5…105)
1. **Broken causeway (x 20–28)** — the Chronari bridge stands only in the Past. Aerin: seed-lilies (x 18.6).
2. **Tide door (x 46)** — wake the sun stone (x 33) and the moon stone (x 39, answers only in the Past).
3. **Temporal chamber (x 52–61)** — cracked stones are whole only in the Past.
4. **Column wall (x 86, top 2.8)** — a toppled column (Present only) is the step. Aerin: seed-colonnade (x 80.2).
5. Mural of the drowned city (x 97), goal x 100.
Optional: Echo Sight steps to the **Tidewatch Alcove** (secret, x 72.5), a Time Shard, two memories, a relic, a data log.

### Level 6 · The Stillwater Vault (`stillwaterVault.ts`, x −5…100) — chapter finale
1. **Ghost order (x 6–20)** — an Echo Sight ghost touches star → sun → moon; repeat it to open the vault gate.
2. **Flooded hall** — a drifting raft (x 25.6, 6.8 m, 5.5 s). Aerin: seed bridge (x 23).
3. **Kael (x 41)** — the man held in a stasis field since the Engine broke; he joins. Waystone at x 45.
4. **Rift (x 48–60)** — stones whole only in the Past (Kael's field also holds them).
5. **Seal court** — sun seal (x 63), lift well (x 66) up to the moon seal (x 69.2, ledge 6.0), star seal
   (x 73, Past only) → the vault door (x 78).
Optional: Echo Sight steps to the **Stasis Cell** (secret, x 87.5), finds as in Level 5. Goal x 95. Completing it
shows the chapter ending (leads into Chapter 3).

## Chapter 3 · Crystal Canyons — environment `crystalCanyons`
New idea: **light beams**. Turn prisms to lead a lamp's light to its receiver (see GAMEPLAY_SYSTEMS).
Crystal blocks light and grows only in the Present, so a Time Shift can clear its way.

### Level 7 · The Prism Road (`prismRoad.ts`, x −5…108)
1. **First light (x 4–18)** — one prism (x 9), one turn: the light door (x 18) opens.
2. **Broken road (x 22–32)** — a floating rock carries you. Aerin: root bridge. Kael: his field slows the rock.
3. **Crystal wall (x 46)** — turn the first prism (x 40) up so the light goes over the wall, walk through in the
   Past, return to the Present and turn the second prism (x 52) → door (x 56).
4. **Hanging stones (x 60–70)** — whole only in the Past. Kael: his field holds them.
5. **Open road (x 73–88)** — the fight *Shadows on the Prism Road* (ENCOUNTER_DESIGN), then the goal (x 103.5).

Optional: Echo Sight steps to the **Lamplighter's Rest** (secret, x 96.5), a Time Shard, two memories, a relic, a data log.

### Level 8 · The Stillpoint (`stillpointLaboratory.ts`, x −5…146) — chapter finale
1. **Light bridge (x 14–24)** — prisms at x 6 and x 11.2 send the light over a boulder. Crystal stops it in the
   Present; in the Past it gets through and switches on a bridge of hard light. Aerin: root bridge.
2. **Gallery (x 31.8–46)** — a lift to the ledge; turn the high prism down and the low prism right → door (x 46).
3. **Broken span (x 50–66)** — flickering stones, then a drifting rock. Aerin: root bridge.
4. **The chamber (x 66–90)** — one lamp burns only in the Past, one only in the Present. The last door (x 90) needs both.

Optional: Echo Sight steps to the **Sealed Office** (secret, x 101.5), finds as in Level 7. Goal x 142; completing it shows
the chapter ending (leads into Chapter 4). The loading hall (x 106–141) lies before the goal, with two fights against advanced enemies (`ENCOUNTER_DESIGN.md`).

## Chapter 4 · Abandoned City — environment `abandonedCity`
New idea: **generators that belong to an age**. Broken in the Present, whole in the Past: started there, they have been running ever since.
A door can need several. Nyra repairs a broken one where it stands. Aaron alone can finish every level.

### Level 9 · The Street of Gears (`gearStreet.ts`)
1. **Works gate (x 17)** — start the generator (x 9) in the Past.
2. **The canal (x 24–34)** — a tram car still crosses it. Aerin: root bridge.
3. **The power court (x 34–66)** — two generators for one door: one on a ledge (lift), one behind rubble that did not lie there in the Past.
4. **Bell Corner (x 84–98)** — the first Rift Hounds.

Optional: Echo Sight steps to the **Watchmaker's Room**, a Time Shard, two memories, a relic, a data log.

### Level 10 · The Engineer's Workshop (`workshop.ts`)
1. **The shift clock (x 20)** — three stones in order; the Moon stone works only in the Past, the Sun stone only in the Present.
2. **The assembly line (x 24–36)** — plates that flicker now and were whole then. Kael holds them; Aerin: root bridge.
3. **The assembly hall (x 38–52)** — the first Memory Phantoms.
4. **Nyra joins (x 58)**, then the workshop door (x 79) needs two generators, one on the crane ledge.

Optional: Echo Sight steps to the **Drawing Room**, and finds as in Level 9.

### Level 11 · The Warden's Works (`wardensWorks.ts`) — chapter finale
1. **Coal gate (x 18)** — in the Past crates stand in the way, so where you shift matters.
2. **The broken gantry (x 22–38)** — flickering plates, then a crane hook. Aerin: iron root.
3. **The furnace lamp (x 38–62)** — a beam that burns only in the Past, over the coal and down.
4. **The twin generators (x 64–74)** — one runs in the Past, one in the Present. The door needs both.
5. **The road, then the Warden** (ENEMY_BIBLE) and the second Time Spear; taking it shows the chapter ending.

Optional: Echo Sight steps to the **Foreman's Office**, and finds as in Level 9.

## Chapter 5 · Echo Caverns — environment `echoCaverns`
Teaches: Echo Sight as a tool for walking. Steps that belong to an age, walls that are not there, and a cave that answers backwards.
A **false wall** (`veil`) is solid until Echo Sight looks at it and never closes on someone standing in it.

### Level 12 · The Answering Dark (`answeringDark.ts`)
1. The answering stones: an echo of a keeper touches Moon, Star, Sun; the cave wants them **last to first**.
2. The remembered steps: a memory of the Present, then, from the rock in the middle, one of the Past. Aerin: root bridges.
3. **The first Ruby**, on the road, cannot be missed. 4. A false wall across the road.
- Optional: the Listening Room (hidden place, relic), a Ruby on the way up, a Ruby behind a second false wall, a Time Shard over the chasm, two memories, a log.
- Road: 14 enemies in three fights.

### Level 13 · The Memory Well (`memoryWell.ts`) — chapter finale
1. The two-tongued gate: backwards again; the Moon stone answers in the Past, the Sun stone in the Present.
2. The well: a drifting slab, then Echo Sight steps. Aerin: roots. 3. Light: up the steps, turn the high prism down, the low one to the door.
4. A false wall. 5. The road, 15 enemies in three fights. 6. The Echo Guardian and the third Time Spear.
- Optional: the Well Keeper's Shelf (hidden place, relic, a Ruby behind a false wall), a Ruby only Echo Sight shows, a Time Shard, two memories, a log.
- Aaron alone can finish both levels; checked with real physics in `tests/echoCaverns.test.ts`.
