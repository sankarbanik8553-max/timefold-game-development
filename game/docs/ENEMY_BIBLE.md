# Enemy Bible

Enemies are corruptions of time: Fracture shadows and echoes that should not exist. They are
**not** living creatures. Defeat means they dissolve into light. Nothing bleeds and no bodies are left behind.

Source of truth in code: `src/enemies/EnemyConfig.ts` (stats), `src/enemies/EnemyRegistry.ts`
(which levels may use which enemies), `src/enemies/EnemyAI.ts` (behaviours). Tests: `tests/combat.test.ts`, `tests/combatM2.test.ts`.

## Progression

| Levels | Tier | Enemies | Status |
|---|---|---|---|
| 1–2 | none | — no enemies; the player learns movement, Time Shift and Echo Sight in peace | enforced (`NO_ENEMY_LEVELS`, tested) |
| 3–7 | basic | Shadowling (L3), Thorn Crawler (L4), Echo Wisp (L5) | **all three implemented** (Milestones 1–2) |
| 8–15 | advanced | Crystal Stalker, Chronari Drone (L8), Rift Hound (L9), Memory Phantom (L10) | **all four implemented** (Milestones 4 and 6) |
| 16–30 | elite | — | not designed yet |
| 31–50 | legendary | — | not designed yet |

Bosses (`src/combat/BossManager.ts`): the **Warden (Ch 4) and the Echo Guardian (Ch 5) are implemented**. Collapsed Core (Ch 7) and
The Keeper (Ch 8) are names only and cannot be spawned.

An earlier tier may appear beside the current one (Level 8 mixes basic and advanced enemies), never a later one.

## Threat: how the same enemy grows (`src/enemies/threat.ts`)

| Per level after Level 3 | Effect |
|---|---|
| Speed | 20 % faster chase than the creature's base in Level 3, then 5 % more per level; never faster than the player |
| Attack pace | half the base wait between attacks in Level 3, shorter in every later level |
| Wind-up | about 15 % shorter, but never under 0.5 s, so every attack can be read |
| Health | +1 on the first level after an enemy's debut, then +1 every second level |
| From Level 4 | a strike no longer cancels an attack that has begun |
| From Level 4 | two may attack at the same moment |
| From Level 5 | after a stagger the creature cannot be staggered again for 0.45–0.7 s: strikes still hurt, but hammering the button no longer freezes it |
| From Level 7 | Thorn Crawler and Crystal Stalker hit for 2 |

After three falls in the same fight, its enemies come back in their plain form, so nobody is stuck behind a seal.
The numbers were tuned with a simulated player, not a person.

## Shadowling — implemented (Milestone 1)

*A knot of the Fracture's shadow that only exists in the Present. In the Past it is an empty
outline: the shadow has not happened yet.*

- **Look** (sculpted model, `public/models/enemies/shadowling.glb`): a dark living flame with a curled tip,
  narrow cyan eyes, small clawed arms, a shard of Fracture crystal in its chest and feet of curling smoke.
  A flame-shaped aura flares magenta in the wind-up. Height about 0.85 m, so roughly half of Aaron's height.
- **Era**: Present only. While the player is in the Past, every Shadowling is *dormant*: it is drawn at
  16 % opacity, it is frozen, it cannot be hit and it cannot hurt.
- **Stats**: 3 HP · patrol 1.2 m/s · chase 3.1 m/s · notices you within 7 m (and 2.6 m of height)
  after 0.45 s · gives up beyond 11 m after 1.5 s.
- **Attack: Shadow Lunge**: 1 damage, 1.25 m reach.
  - **Telegraph** 0.65 s, above the 0.5 s minimum that every enemy must meet. During it the aura,
    eyes and shard turn magenta and flare, the body coils down, and a magenta strip on the ground
    shows exactly how far the lunge reaches.
  - Active 0.18 s, recover 0.75 s, cooldown 1.4 s.
- **Reactions**: each hit staggers it for 0.35 s with a knockback of 4.5 m/s and a white flicker.
  When defeated, it dissolves over 0.8 s.
- **States**: Idle → Patrol → Detect (a gold diamond spins above it) → Chase → PrepareAttack
  (telegraph) → Attack → Recover → Chase…; Stagger and Defeated can be reached from any living state.
- **Fair play**:
  - only one enemy attacks at a time in Levels 3–4, two from Level 5 (attack tokens);
  - it never walks off ledges or through walls and doors (ground probe from the level's own blocks);
  - its body stops the player's stride, but never pushes: it can be jumped, and walking away always works;
  - Kael's slow field slows it to 35 %.

## Thorn Crawler — implemented (Milestone 2)

*Bramble that grew over the Heartwood paths, before and after the Fracture alike. It does not
hunt; it holds its ground.*

- **Behaviour: guard.** It is rooted to the spot where it appeared and never moves more than
  1.8 m from it, however far the player goes. It blocks a narrow stretch of path, but it has no
  collider and is only 0.7 m tall, so the player can always jump over it or walk past.
- **Look** (sculpted model, `public/models/enemies/thornCrawler.glb`): a beetle-like shell of woven dark roots with
  carved thorns, green eyes and leaves. Ten more thorns shoot out in the wind-up and burst; it sinks down while it recovers.
- **Era**: both. A Time Shift does not help here, because the bramble exists in both eras.
- **Stats**: 4 HP · patrol 0.5 m/s · chase 1.1 m/s (slow) · notices you within 5 m after 0.5 s.
- **Attack: Thorn Burst**: 1 damage, 1.35 m reach **on both sides at once**.
  - **Telegraph** 0.9 s (the longest of the basic enemies): the thorns lengthen, turn magenta and
    shiver, and a magenta strip shows the reach on both sides.
  - The wind-up **cannot be interrupted**: strikes during the bristle do damage but do not stagger it.
  - Active 0.25 s, then a **1.3 s recovery** with drooping thorns and dimmed eyes. This is the moment to strike.
- **What it teaches**: read the wind-up, step out, then punish the recovery. Mashing the attack
  key does not stop it.

## Echo Wisp — implemented (Milestone 2)

*A loose echo of light that has slipped out of its moment. It flickers in and out of time.*

- **Behaviour: phaser.** It floats 0.95 m above the ground (over gaps and water too). While
  chasing, every 3.2 s it **fades out of time for 1 s** and reappears about 3.2 m away, on the
  far side of the player if there is safe space there.
  - A shimmering ring marks where it will return.
  - It never reappears within its own reach of the player.
- **While faded** it is a faint afterimage. It cannot be struck, it cannot attack, and it does
  not hold the attack token (so it never stalls another enemy's turn).
- **Echo Sight** (Aaron) reveals it: a faded wisp is drawn clearly with a violet halo and can be struck.
  A strike knocks it back into time.
- **Look** (sculpted model, `public/models/enemies/echoWisp.glb`): a round pale-blue spirit with large eyes, a crystal crown,
  petal fins and a tail of mist, in a soft halo with three orbiting motes.
- **Era**: both.
- **Stats**: 2 HP · chase 2.2 m/s · notices you within 8 m.
- **Attack: Echo Pulse**: 1 damage, 1.1 m reach all around it.
  - Telegraph 0.7 s: the halo swells and turns magenta.
  - Active 0.2 s, recover 0.6 s.
- **What it teaches**: keep track of a target that moves around you (the "minor distraction"),
  and use an ability, Echo Sight, in combat.

## Stillwater Guardian — implemented (Milestone 3)

*A statue of the Chronari that never put its burden down. It stands watch over the vault's Time Spear.*

- **Role**: the keeper of Level 6's Time Spear. It is neither a regular enemy nor one of the four story bosses. Data: `src/bosses/GuardianConfig.ts`.
- **Look** (sculpted model, `public/models/enemies/guardian-body.glb`, `guardian-fist.glb`): a helmed statue of drowned stone and bronze
  with two floating fists. The halo, the core and its shutters are still built in code.
- **Rule**: its core can be struck only while it is open (gold), after each attack.
- **Attacks**, in a fixed order that can be learned. Each costs 1 vitality:
  - *Slam*: both fists, 2.4 m reach. Step back, or leap.
  - *Wave*: runs along the ground. Leap it, or be in the other age.
  - *Tidebreak*: a slam that sends a wave both ways.
- **Phases** (3 strikes each):

| Phase | Attacks | Wind-up | Core open | New idea |
|---|---|---|---|---|
| 1 Rising Tide | slam | 1.1 s | 2 s | Wait for the opening |
| 2 The Ward | wave, slam | 1 s | 2.4 s | The ward exists in one age: Time Shift past it |
| 3 Breaking Point | tidebreak, slam | 0.95 s | 1.8 s | Two dangers at once |

- **Never a wall**: the ward cracks by itself after 3 attacks, so characters without Time Shift can win. After 3 falls
  it needs fewer strikes and stays open longer. Kael's field slows it and thins the ward; Echo Sight shows the reach of the coming attack.

## Crystal Stalker — implemented (Milestone 4)

*An animal of the canyon that grew crystal when the Fracture came, and never stopped.*

- **Behaviour: shielder.** It raises a **crystal shell** when the player first comes within 5.5 m, and again after it was hurt
  and has rested for 3 s. While the shell stands (up to 5 s) every strike is turned aside.
- **Ways through the shell**:
  - wait: its own pounce shatters it;
  - Time Shift: the crystal does not exist in the Past, so the shell falls at once and none grows there;
  - it falls by itself after 5 s.
- **Attack: Pounce**: 1 damage, a long leap forward. The strip on the ground shows all the ground it covers.
  Telegraph 0.8 s, then a **1.4 s recovery**, dim and low. This is the moment to strike.
- **Stats**: 5 HP · chase 2.6 m/s · notices you within 8 m. **Era**: both.
- **Look** (sculpted model, `crystalStalker.glb`): a low predator of dark rock with violet crystal along its back.
  The shell is a ring of tall pale-blue crystals, built in code, so it stands out from the violet scenery.
- **What it teaches**: some strikes do nothing; make the opening first.

## Chronari Drone — implemented (Milestone 4)

*It was told to guard the crates until the wagons came back. The crates are gone. So are the wagons.*

- **Behaviour: gunner.** It hovers 2.2 m up, out of a standing strike, and keeps about 4.5 m away.
- **Attack: Bolt**: 1 damage. A line shows where it aims for 1.4 s. The line follows the player at first, then
  thickens and **locks 0.8 s before the shot**. Running either way after that dodges the bolt (tested with a 0.25 s reaction).
  Kael's field slows bolts.
- **Ways to beat it**:
  - the **control post** (E or the hand button, any character) switches it off for 6 s: it drops to the ground. The post
    then recharges for 6 s;
  - jump and strike it in the air. A strike while it aims stops the shot.
- **Stats**: 4 HP · moves 2 m/s · notices you within 10 m. **Era**: both.
- **Look** (sculpted model, `chronariDrone.glb`): a round bronze and navy guard machine with a clock-face lens and two ring fins.
- **What it teaches**: attacks can come from a distance, and technology in the room can help.

## Rift Hound — implemented (Milestone 6)

- **Where**: Level 9, Bell Corner, then on the roads of Levels 9–11. **Era**: both.
- **Behaviour**: a tracker. It follows you further and faster than anything before it (3.7 m/s before the level's threat) and leaps 8.5 m/s.
  While it crouches it keeps turning with you; in the last 0.4 s it locks its direction. Dodge **then**, not at the first sign.
- **Its weakness is its ears**: a **street bell** nearby draws it away. It does not look back while it listens, so it can be struck.
- **Stats**: 4 HP before the level's threat · wind-up 0.85 s · 1 damage.
- **Look** (sculpted model, `riftHound.glb`): a lean dark hound with cyan cracks in its hide.
- **What it teaches**: dodge late, and use the street.

## Memory Phantom — implemented (Milestone 6)

- **Where**: Level 10, the assembly hall, then on the roads of Levels 10–11. **Era**: both.
- **Behaviour**: a mimic. Every few seconds it fades and returns as **three**: itself and two echoes. Only the real one can hurt.
- **Three ways to tell**: only the real one has a shadow and marks the ground before a strike; **Echo Sight** shows it at once; striking an echo bursts it.
- Its health bar is hidden while the echoes are out (unless Echo Sight is on), because the bar would give it away.
- **Stats**: 5 HP before the level's threat.
- **Look** (sculpted model, `memoryPhantom.glb`): an empty robe that remembers being a person.
- **What it teaches**: look before you strike.

## The Warden — implemented (Milestone 6, first boss)

- **Where**: the end of Level 11, in front of the second Time Spear. 3.2 m of bronze and iron with a furnace behind its hatch.
- It was told to let nothing through until its maker came back, and nobody ever told it anything else.
- Four phases with 3 HP each. Its hatch opens only after an attack; strikes at other moments do nothing.

| Phase | Attacks | What is new |
|---|---|---|
| 1 The Watch | slam, steam vents | Grates in the floor glow, then blow steam: stand between them |
| 2 Sealed Armour | slam, floor steam, vents | The hatch is sealed. Lead it to a gold post and overload it, or use Nyra's Shock Pulse |
| 3 Two Ages | floor steam, slam, vents | A ward of one age: Time Shift to the other age and strike |
| 4 Overpressure | steam both ways, vents, slam | Everything faster, no ward and no seal |

- **Nobody can get stuck in phase 2**: after four attacks without an overload the hatch opens by itself (`PLATE_PATIENCE`).
- **Era**: both; the ward of phase 3 belongs to one. **Reward**: the Time Spear and the end of Chapter 4. No Rubies.
- **Look**: sculpted body (`warden-body.glb`), posts, grates and steam made in code. One piece without a skeleton, moved in code.

## The Echo Guardian — implemented (second boss, Level 19; an echo of it in Level 13)
> Since 2026-12-25 Level 13 has an echo of it with the first two phases below (`WELL_ECHO`). The real one (`ECHO_GUARDIAN`) stands in Level 19:
> *Two Memories*, *The Choir* (walls of sound on two of the three paths, step to the quiet one), *A Hall of Itself* and *Every Moment at Once*.


- **Where**: the bottom of the Memory Well, Level 13. It keeps every sound the caverns ever heard. It is not evil: it makes sure nothing is lost.
- Its core opens only after an attack and closes after two strikes.

| Phase (HP) | Attacks | What is new |
|---|---|---|
| 1 It Remembers (3) | slam, **recall** | The places of its last slams (up to three, marked with rings) strike again: stand where it has not struck |
| 2 False Echoes (4) | wave, slam | Three figures, one real. Echo Sight wipes the false ones away; the real one also has a shadow and marks on the floor |
| 3 Two Memories (5) | slam, wave, recall | A ward of one age: Time Shift to the other and strike |
| 4 Every Moment at Once (5) | slam, waves both ways, recall | Faster, no ward, no disguise |

- **Nobody can get stuck**: a strike on a false figure only unmakes it; after a few empty openings the false ones fade by themselves, and so does the ward.
- **Reward**: the third Time Spear and the end of Chapter 5. No Rubies.
- **Look**: the Stillwater Guardian's sculpt in violet, with new effects in code. **It has no model of its own.**

## Elite enemies (planned, cannot spawn)

Four names are reserved in `PLANNED_ENEMIES` for Levels 16 and later. The owner decided on 2026-12-24 that they wait until those
levels exist. `validateEncounter` rejects any enemy that is not implemented.
