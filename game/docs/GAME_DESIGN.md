# TIMEFOLD — The World That Changes · Game Design Document

## Pitch
A cinematic 2.5D adventure-puzzle platformer. Aaron, a young explorer, finds the **Time Core**, a
Chronari wrist device that lets him shift the world between **Present** (ruined after the Great
Fracture) and **Past** (the Chronari golden age). Every level is one world in two states; solving it
means reading both.

## Platforms
Web (desktop + mobile browsers, itch.io HTML5) and Android (Capacitor). Free to play to the end — **no paywalls**.

## Pillars
Explore · Solve · Manipulate Time · Switch Characters · Progress the Story.

## Core loop
Explore the area → use abilities → solve the puzzle → reach a checkpoint → unlock lore/rewards.

## Structure
8 chapters, 50 levels (4+2+2+3+8+8+11+12):
| Ch | Region | Levels | Key beats |
|---|---|---|---|
| 1 | Ancient Forest | 1–4 | Discover the Time Core, learn core mechanics, **recruit Aerin (L3)** |
| 2 | Sunken Ruins | 5–6 | Submerged ruins, temporal chambers, **recruit Kael (L6)** |
| 3 | Crystal Canyons | 7–8 | Energy puzzles, Chronari experiments, hidden routes |
| 4 | Abandoned City | 9–11 | Ancient machinery, generators, **recruit Nyra (L10)**, Boss: The Warden |
| 5 | Echo Caverns | 12–19 | Echo Sight challenges, memory fragments, Boss: Echo Guardian |
| 6 | Temporal Peaks | 20–27 | Unstable time zones, complex platforming, combined abilities |
| 7 | Time Lab | 28–38 | Chronari research, the true history, the Keeper revealed, Boss: The Collapsed Core |
| 8 | Final Timeline | 39–50 | Confront the Keeper, restore the flow of time, ending choice |

## Characters & switching
Aaron (Time Shift, Echo Sight) is always available; Aerin, Kael and Nyra join at L3/L6/L10.
Switching: **max 3 per level, only at checkpoints**, locked characters unselectable, puzzle state persists,
and **Aaron alone can finish every mandatory level** (companions open optional routes/secrets).

## Time Core abilities
| Ability | Behaviour | Milestone |
|---|---|---|
| Time Shift | Toggle Present/Past; objects exist in one era, both, or change between them. 0.9 s cooldown. Blocked if a solid would appear inside the player. | ✅ M1 |
| Echo Sight | Reveal past events, hidden objects, symbols and clues for a short window. | M2 |
| Time Resonance | Interact with overlapping timelines/unstable zones (late game). | M5+ |
| Temporal Rewind | Optional short rewind for puzzle recovery only. | M5+ |

## Enemies & bosses (no combat in M1)
Time Wraith (common), Chronari Drone (ranged), Fracture Beast (elite), Temporal Sentinel (heavy).
Bosses: The Warden (ch.4, built), Echo Guardian (ch.5, built), The Collapsed Core (ch.7), The Keeper (ch.8, final).
Design rule: encounters are solved primarily with time mechanics, not reflex combat.

## Collectibles & progression
Chronari Relics (lore), Memory Fragments (past events), Data Logs (research/truth), Time Shards
(upgrade the Time Core), Rubies (from Level 12, off the main road; recruit characters in the lobby), Hidden Rooms (optional challenges), Achievement Badges.

## Ending & replayability
Multiple endings based on choices; unlocks kept; New Game+; 100 % completion tracking; secret challenges.

## Accessibility
Reduce-motion setting (removes shakes/spins/grain animation), adjustable camera sensitivity, remappable
layout planned, large touch targets, no timing-critical mandatory inputs during shifts.
