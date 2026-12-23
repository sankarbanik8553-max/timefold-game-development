# Encounter Design

## Principles

1. **Warn before every spawn**: a light column and a shimmer rise 1.2 s before the enemy appears,
   at least 6 m from the player and never on top of them.
2. **Telegraph every attack**: at least 0.5 s, readable by colour, shape and a reach strip on the ground.
3. **One attacker at a time**: the attack token makes groups fair.
4. **Never block progress**:
   - optional fights;
   - no enemy colliders;
   - walking away ends the fight (more than 8 m past the arena);
   - defeat returns the player to the waystone with no loss.
5. **Time is the answer**: every basic enemy has a time-based weakness or escape. Shadowlings
   vanish in the Past.
6. **No farming**: a cleared encounter stays cleared (saved flag). One-time rewards are given once,
   and Rubies only from Level 12.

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

## Next encounters (planned)

| Level | Idea | Needs |
|---|---|---|
| 4 | Thorn Crawlers on Heartwood walls | Thorn Crawler design and implementation |
| 5 | Echo Wisps seen only with Echo Sight | Echo Wisp design and implementation |
| 6–7 | Mixed basic groups | the above |
