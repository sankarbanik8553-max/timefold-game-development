# TIMEFOLD — Levels 13 to 25: report, plan and movement proposals

Written 2026-12-24 for the owner's review. **Nothing in the game was changed for this. No credits were used.**

> **Standing rule from the owner (2026-12-24): ask each time before using credits.** This covers pictures, 3D models, voices, music, sounds and video,
> in every tool, also for small amounts. Name the asset, the reason, the tool and the price first.

---

## 1. Report: where the project stands

| Question | Answer |
|---|---|
| Engine | Three.js 0.187, Rapier physics, TypeScript, Vite. Android through Capacitor. Lobby: React |
| Levels ready | **1–13**, not 12: Milestone 8 finished Levels 12 and 13 today |
| Last tests (today) | 576 game unit tests, 18 browser suites, 77 + 157 lobby tests: all passed at their last run |
| Characters | Aaron, Aerin, Kael, Nyra playable in levels; five more stand in the lobby only |
| Enemies built | 7: Shadowling, Thorn Crawler, Echo Wisp, Crystal Stalker, Chronari Drone, Rift Hound, Memory Phantom |
| Guardians built | 3: Stillwater Guardian (L6), The Warden (L11), Echo Guardian (L13) |
| Enemy names without a model or behaviour | Fracture Beast, Temporal Sentinel, Void Stalker, Chrono Warden; and Ancient Colossus, Fracture Sovereign, Chrono Devourer, Keeper's Guardians |
| Enemy behaviour | Idle, patrol, detect, chase, prepare, attack, recover, stagger, defeat are there. **Missing: investigate** (hear something and go and look) |
| Asset places | `game/public` (26 MB: models 12, scenery 6.2, sound 3.4, backgrounds 2.2, screens 1.9), `website/public` |

### Your players are right about the movement
In the code, the player reads only left and right, and every step is pulled back to one line (`Player.ts`, `movement.ts`). Enemies also know only left and right.
There is running, jumping and falling. No dash, climbing, wall moves or depth.

### Known problems
- Never tested on a real phone. No person has judged Levels 7–13.
- Echo Guardian uses an older guardian's model in violet and has no own sound or music.
- The asset list exists (`ASSET_MANIFEST.md`), but without your new columns: ID, approval status, integration status.
- Characters bought with Rubies cannot be played in levels.
- The game's own plan still says 20 levels. Your new plan (50, with 12–19 Caverns and 20–27 Peaks) matches the lobby map, so the game plan should change to it.

### Tools here
| Tool | State |
|---|---|
| ElevenLabs (pictures incl. Nano Banana Pro, video, voice, music, sounds) | connected; about 101,700 of 126,500 credits left this month |
| Meshy (3D models) | about 14 credits left when last seen: not enough to plan new models on |
| ForgeGUI | connected; balance not checked |

---

## 2. Four things in the new plan that clash with the game

| | What clashes | My suggestion |
|---|---|---|
| A | Level 13 is already built as **The Memory Well** and ends with the Echo Guardian. Your plan has *The Forgotten Passage* there, and the guardian in Level 19 | Keep the level and its puzzles, rename it, and **move the boss to Level 19** in a stronger form. No work is thrown away |
| B | Enemies: Level 12 has 14, Level 13 has 15. Your table says 8–10 for Levels 13–15, so the game would get **easier** there | Never go below 14, and grow from there (table below) |
| C | Levels 3 and 4 have 5 enemies and Level 5 has 7. Your rule says at least 7–8 in every level, but also "preserve Levels 3–7" | Leave them, unless you tell me to add enemies |
| D | Eight enemies on your list do not exist yet. Each needs a 3D model, which costs credits | First new behaviour with models we have. Ask you for each new model |

---

## 3. Plan for Levels 13–25

Enemy numbers: *yours* = your table, *mine* = without a drop after Level 12.

### Region 1 · Echo Caverns

| Level | Theme | Story purpose | What makes it different | Enemies yours / mine | Reward | Done when |
|---|---|---|---|---|---|---|
| 13 The Forgotten Passage | Sealed road of a lost expedition | Someone tried to follow the Engine, and was stopped | Answers that must be given backwards; false walls (built) | 8–10 / 15 | First expedition log | The seal is open |
| 14 The Crystal Cathedral | Hall of giant crystals that keep memories | The Chronari feared forgetting more than death | Going **up**: light and height; crystals sing when struck | 8–10 / 14 | First new movement power | The great crystal is lit |
| 15 The Lost Settlement | Homes, a school, a market | What happened to ordinary people | Quiet exploring, few but clever ambushes; one house in two ages | 8–10 / 14 | A villager's story in five parts; Rubies | The bell calls the village home |
| 16 The Memory Labyrinth | The same rooms, remembered differently | Memories can lie | Rooms repeat with one thing wrong; the wrong thing is the way | 10–12 / 15 | Upgrade of Echo Sight | You leave by the door that never was |
| 17 The Shattered Observatory | Machine for looking at futures | The Keeper saw one future and wanted only that | Turn huge rings; stars as a map; drones that work as a team | 10–12 / 15 | Star map; hidden room | The sky machine turns |
| 18 The Heart of Echoes | Ages lie on top of each other | How the Great Fracture began, seen from inside | Fights and puzzles while the age changes by itself, with a warning | 10–12 / 16 | Memory of the Fracture | You reach the still centre |
| 19 The Guardian of the Caverns | The deepest hall | Whose voice was cut out of the well | Echo Guardian, full form, after a last climb | 12–15 / 16 + boss | Third Time Spear; Caverns finished | The Guardian steps aside |

### Region 2 · Temporal Peaks

| Level | Theme | Story purpose | What makes it different | Enemies yours / mine | Reward | Done when |
|---|---|---|---|---|---|---|
| 20 The Ascending Frontier | From the dark into huge open sky | The Engine was carried up here | Wide views, ground that breaks and mends | 12–15 / 16 | Second new movement power | The first camp is reached |
| 21 The Frozen Timeline | An avalanche stopped in mid-air | One second has lasted a thousand years | Walk on frozen things; wake small parts of them | 12–15 / 17 | Someone frozen speaks | The second is let go |
| 22 The Skybound Ruins | City hanging over valleys | A lost chapter: not all Chronari agreed | Moving between floating islands; sky enemies | 12–15 / 17 | Page of the rebels; Rubies | The last bridge holds |
| 23 The Storm Corridor | Pass with time storms | The Engine still pulls at the world | Speed, wind and lightning on a rhythm; short shelters | 15–18 / 18 | Storm upgrade | You come out ahead of the storm |
| 24 The Temple Beyond Time | Temple that guards a secret | **The big discovery:** what the Engine answered | Calm, large puzzle using all powers, broken by elite guards | 15–18 / 19 | Key to the peak | The inner door opens |
| 25 The Peak of Fractures | The place where the sky broke | Ends part one, opens the question of the Keeper | Climb, then a guardian in three places of the mountain | 18–22 / 22 incl. boss | Fourth Time Spear; end of part one | The guardian is answered |

### Milestones

| | Levels | New for the player | Work without credits | Likely credit requests (asked one by one) |
|---|---|---|---|---|
| 0 | – | A small test room with the movement you choose | All of it | None |
| 1 | 13–15 | First new power, "investigate" for enemies, ambushes | Levels, puzzles, story, tests | Perhaps one background for the Cathedral |
| 2 | 16–17 | Memory rooms, teams of enemies, first elite | Same | One elite model |
| 3 | 18–19 | Ages that change by themselves, Echo Guardian in full form | Same | Boss music and voice; perhaps its own model |
| 4 | 20–22 | New region, second power | Same | Backgrounds for the Peaks; one or two enemies |
| 5 | 23–24 | Storms, elite groups | Same | One elite model; storm sounds |
| 6 | 25 | Large guardian, end of part one | Same | Guardian model; a short closing film if you want one |

Enemy identity: **Caverns** = memory, shadow, crystal, old machines. **Peaks** = storm, frozen time, sky ruins.
They get harder by hearing, flanking, protecting each other and using the place, not only by more health.

---

## 4. Twelve ideas for movement

What was read is listed at the end. Where I name a game without a link, it is from my own knowledge and was not checked today.

### 1. The Fold
*Experimental idea for this game. Folding worlds exist in some puzzle games (for example *A Fold Apart*), so the idea of folding is not new; folding a fighting-and-running road through time is uncommon.*

- **In short:** The land has glowing fold lines. Aaron pulls two of them together like paper: the ground between lifts away and two far places touch.
- **How it feels:** You see a tower 60 metres away. You fold the road, step across, and let the land open behind you.
- **Link to time:** The Chronari folded time; the Great Fracture left creases in the world. It is the name of the game as a button.
- **Unlike ordinary movement:** You do not cross the distance. You remove it.
- **Exploration:** Folds hide places: a cave exists only while the road is folded. A different pair of lines makes a different map.
- **Combat and puzzles:** Fold away the ground under a group, bring a far enemy next to you alone, or bring a key object to its lock.
- **Difficulty to build:** High. Fold lines are placed by hand, so each fold is a known swap of level pieces, not free folding.
- **On Android:** Safe if folded land is hidden while closed: less is drawn, not more. The folding moment needs care.
- **Good:** The strongest identity of all twelve; easy to show in a 10-second video.
- **Bad:** Needs special level design; must be taught slowly; enemies and checkpoints need rules for folded land.
- **Fits the game we have?** Partly. Running and jumping stay. Level pieces and enemies need a new 'folded' state. Only new levels use it.

### 2. Three Paths (depth lanes)
*Established mechanic, adapted.*

- **In short:** The road has up to three lanes: near, middle and far. Up and down on the stick steps between them.
- **How it feels:** You see a wolf rush, step to the far lane, go round a broken pillar and strike from behind.
- **Link to time:** Lanes can belong to an age: the far lane is a ruin in the Present and a street in the Past.
- **Unlike ordinary movement:** It adds the missing direction, towards and away from the screen.
- **Exploration:** Side doors, items behind walls, two routes through one place.
- **Combat and puzzles:** Dodge sideways, get surrounded, get behind shields. Beams and blocks on different lanes.
- **Difficulty to build:** Medium. The code locks everyone to one line now; the player, enemies, bolts and pickups each need a lane.
- **On Android:** Very little extra cost.
- **Good:** Directly answers what players said; learned in seconds; makes fights richer at once.
- **Bad:** Not unusual by itself; lanes must be easy to read on a small screen.
- **Fits the game we have?** Yes, step by step. Old levels stay on one lane and keep working.

### 3. Sky Moves
*Established mechanics (many platform games), adapted.*

- **In short:** Wall-run, ledge grab, an air dash and a short glide on the scarf.
- **How it feels:** Run up a wall, leap, dash across the gap, catch the edge.
- **Link to time:** The dash is a small skip in time: Aaron leaves a cyan trace where he would have been.
- **Unlike ordinary movement:** Moves join into one flow instead of run, stop, jump.
- **Exploration:** Levels can go up and down, not only right. Good for the Peaks.
- **Combat and puzzles:** Dash through an attack, drop on an enemy from above.
- **Difficulty to build:** Low to medium. The movement rules are in one small, tested file.
- **On Android:** No real cost. Needs new animations, first tried with the ones we have.
- **Good:** Best improvement for the least risk.
- **Bad:** Common in other games. More buttons on a phone, so dash must share a button.
- **Fits the game we have?** Yes. New moves are earned from Level 14, so old levels are not broken by them.

### 4. Return Mark
*A combination. Returning to a marked place exists in other action games.*

- **In short:** Leave a glowing copy of yourself, go on, then snap back to it and keep your speed.
- **How it feels:** Drop a mark on a ledge, fall past a danger, grab the crystal, snap back before you land.
- **Link to time:** You return to the moment you marked, with your health of that moment or your speed of now.
- **Unlike ordinary movement:** Falling becomes a tool.
- **Exploration:** Risky side trips with a way back; a jump that needs speed gained somewhere else.
- **Combat and puzzles:** Strike, snap back out of danger; hold a switch and return through the door.
- **Difficulty to build:** Low to medium.
- **On Android:** No real cost: one extra figure.
- **Good:** One button, deep to master, great for speed players.
- **Bad:** Can skip puzzles if levels do not plan for it.
- **Fits the game we have?** Yes, almost entirely added on top.

### 5. Second Self
*Established (record and replay, as in *Braid* and *The Talos Principle*), adapted.*

- **In short:** Record a few seconds of yourself. Your past self then does it again, solid, beside you.
- **How it feels:** You hold a lever for five seconds, then walk through the door your past self is holding open.
- **Link to time:** Your own past helps you. It continues our Past Self race.
- **Unlike ordinary movement:** You are two people in one moment.
- **Exploration:** Doors and lifts that need two; climb on your own shoulders.
- **Combat and puzzles:** Your past self strikes from the other side; some guards can only be opened from both.
- **Difficulty to build:** Medium. We already record runs, but the copy has no body and cannot act.
- **On Android:** One more character model on screen; the fallback is a simpler figure.
- **Good:** Smart puzzles without new art.
- **Bad:** Slows the pace; waiting must stay under about six seconds.
- **Fits the game we have?** Yes, mostly. It needs a body, switches and strikes for the copy.

### 6. Turn Back One Thing
*Established (Recall in *Zelda: Tears of the Kingdom*), adapted.*

- **In short:** Point at one object and run its own time backwards.
- **How it feels:** A bridge fell long ago. You turn it back, and its stones fly up under your feet.
- **Link to time:** Only that object goes back; the world does not.
- **Unlike ordinary movement:** The level moves for you; you ride broken things as they mend.
- **Exploration:** Ride a falling rock up a waterfall; mend a stair for ten seconds.
- **Combat and puzzles:** Send a bolt back to its owner; put a fallen pillar back on an enemy.
- **Difficulty to build:** Medium. Objects need a written path, not free physics.
- **On Android:** Good with written paths. Free physics for many objects would be too heavy.
- **Good:** Beautiful and easy to understand.
- **Bad:** Close to a famous game, so it would not feel new alone. Aiming on touch needs help.
- **Fits the game we have?** Yes. It adds to our moving platforms and bolts.

### 7. Echo Rails
*A combination: rail riding plus our Echo Sight.*

- **In short:** Echo Sight shows the paths that carts, birds and storms took long ago. Aaron can ride them at speed.
- **How it feels:** A golden line appears across the valley. You jump on and race along a road that is no longer there.
- **Link to time:** You travel on the memory of a movement.
- **Unlike ordinary movement:** Speed and flow; you jump from rail to rail.
- **Exploration:** Fast ways between regions, hidden rails to secrets.
- **Combat and puzzles:** Strike while passing; lead an enemy onto a rail and let the memory carry it off.
- **Difficulty to build:** Medium. A path follower and a camera that keeps up.
- **On Android:** Fine, but fast travel must not load anything on the way.
- **Good:** Exciting moments; perfect for the Storm Corridor.
- **Bad:** Little freedom while riding; best as a highlight, not all the time.
- **Fits the game we have?** Yes, as separate stretches in new levels.

### 8. The Lens
*Less common. Seeing another time through a device exists (*Dishonored 2* has one).*

- **In short:** A round window around Aaron in which the other age is real. Outside it, nothing changes.
- **How it feels:** You walk through a ruin, and the old hall blooms around you and fades behind you.
- **Link to time:** Two ages at the same time instead of one after the other.
- **Unlike ordinary movement:** You carry your own ground with you.
- **Exploration:** Find rooms by walking the circle along walls.
- **Combat and puzzles:** Half an enemy in the circle is only half there: strike the part that is. Throw the Lens to open a way.
- **Difficulty to build:** High. Both ages must be drawn together and cut at the edge.
- **On Android:** **The riskiest here:** up to twice the drawing inside the circle. Only small rooms.
- **Good:** The most beautiful one.
- **Bad:** Heavy for weak phones; edge cases when standing on the border.
- **Fits the game we have?** Partly. Time Shift stays. Collision and drawing need new work.

### 9. Which Way Is Down
*Established (gravity change), adapted.*

- **In short:** In broken places 'down' turns: walls and ceilings become floors.
- **How it feels:** You step over an edge and the whole valley turns; the waterfall now flows sideways.
- **Link to time:** The Fracture bent time and weight together. In the Past, down is still down.
- **Unlike ordinary movement:** The same room is four rooms.
- **Exploration:** Suspended ruins, upside-down halls.
- **Combat and puzzles:** Drop enemies off by turning the room; let blocks fall sideways.
- **Difficulty to build:** High. Our physics tool lets us change 'up', but we apply gravity ourselves, and the enemies, camera and effects all assume the normal way.
- **On Android:** No big cost.
- **Good:** Spectacular in the Peaks.
- **Bad:** Can confuse people or make them dizzy; needs a calm camera option.
- **Fits the game we have?** Partly. Best in a few special rooms.

### 10. Winding World
*Established (*Klonoa* style: a path that bends through a 3D world).*

- **In short:** You still run along a path, but the path curves round towers and through valleys, and the camera turns with it.
- **How it feels:** The road spirals up a mountain and you see where you were, far below.
- **Link to time:** Paths can cross: the lower road is the same place, earlier.
- **Unlike ordinary movement:** The picture feels fully 3D while the controls stay simple.
- **Exploration:** See secrets before you can reach them. Choose between two bends.
- **Combat and puzzles:** Enemies shoot from the road across the gap.
- **Difficulty to build:** High. All our scenery stands along a straight line; it must be bent, and the painted far background needs replacing where the camera turns.
- **On Android:** Medium risk: turning shows more scenery.
- **Good:** The biggest jump in looks without harder controls.
- **Bad:** Much work, and players may still say 'I only go forward'.
- **Fits the game we have?** Partly. New levels only.

### 11. Free Ground
*Established (full movement in all directions).*

- **In short:** Real free movement in marked places: villages, halls, boss arenas.
- **How it feels:** The path opens into a wide square. You walk anywhere and the enemies come from all sides.
- **Link to time:** Open places can be seen in both ages.
- **Unlike ordinary movement:** No line at all.
- **Exploration:** Villages with houses and people's stories.
- **Combat and puzzles:** Circling, flanking, bosses from all sides.
- **Difficulty to build:** Very high. Enemies know only left and right today. Their thinking, every attack, camera and aiming would be new.
- **On Android:** Medium to high risk: open views draw much more.
- **Good:** The fullest answer to 'one axis'.
- **Bad:** In practice a second game inside the game. Slowest to build and test.
- **Fits the game we have?** No, not without rebuilding fights and enemies.

### 12. Rebound
*Established (Bash in *Ori*), adapted.*

- **In short:** Freeze an enemy or a bolt for a blink, choose a direction, and throw yourself off it.
- **How it feels:** No ground left: you leap from drone to drone across the chasm.
- **Link to time:** The Time Core stops one thing for one heartbeat.
- **Unlike ordinary movement:** Enemies become stepping stones.
- **Exploration:** Places you reach only by using enemies.
- **Combat and puzzles:** Dodge, attack and jump in one move; send bolts back.
- **Difficulty to build:** Medium.
- **On Android:** No real cost.
- **Good:** Makes many enemies fun, which fits your wish for more of them.
- **Bad:** Aiming on a phone needs slow motion and big arrows.
- **Fits the game we have?** Yes, on top of our enemies and bolts.

---

## 5. Comparison

My own judgement, 1 = weak, 5 = strong. Nothing here was measured or tried by players. For *easy to learn*, *fits*, *cheap to build* and *phone*, 5 is the good side.

| Idea | Fun | Special | Easy to learn | Replay | Fits our game | Cheap to build | Phone | Total |
|---|---|---|---|---|---|---|---|---|
| 1 The Fold | 5 | 5 | 3 | 4 | 3 | 2 | 4 | 26 |
| 2 Three Paths | 4 | 2 | 5 | 3 | 4 | 3 | 5 | 26 |
| 3 Sky Moves | 5 | 2 | 4 | 4 | 5 | 4 | 5 | 29 |
| 4 Return Mark | 4 | 4 | 4 | 5 | 5 | 4 | 5 | 31 |
| 5 Second Self | 4 | 3 | 3 | 3 | 4 | 3 | 4 | 24 |
| 6 Turn Back One Thing | 4 | 3 | 4 | 3 | 4 | 3 | 4 | 25 |
| 7 Echo Rails | 4 | 3 | 5 | 3 | 4 | 3 | 4 | 26 |
| 8 The Lens | 4 | 5 | 3 | 3 | 2 | 2 | 1 | 20 |
| 9 Which Way Is Down | 4 | 3 | 2 | 3 | 2 | 2 | 4 | 20 |
| 10 Winding World | 4 | 3 | 5 | 2 | 2 | 1 | 3 | 20 |
| 11 Free Ground | 4 | 2 | 4 | 4 | 1 | 1 | 2 | 18 |
| 12 Rebound | 5 | 3 | 3 | 4 | 4 | 3 | 5 | 27 |

The total is only a help. It treats all columns as equal, and "special" matters most to you.

## 6. Which ones together

| Package | Ideas | Result | Risk |
|---|---|---|---|
| **A · Recommended** | 2 Three Paths + 3 Sky Moves + 1 The Fold | Ends the single line, makes running fun, and adds one power no player will mix up with another game | Medium |
| B · Safe | 3 Sky Moves + 4 Return Mark + 12 Rebound | Fast, fluid, quickest to build. Still one line | Low |
| C · Bold | 1 The Fold + 10 Winding World + 9 Which Way Is Down | The most spectacular, for the Peaks above all | High |

**Why A:** Three Paths answers what your players said. Sky Moves makes every second feel better. The Fold gives the game its own face.
They come one after another: paths first, Sky Moves in Level 14, The Fold in Level 16 and in full in the Peaks.

## 7. How time becomes part of the world

One simple rule set, so that players can learn it:

1. **Time Shift** changes *where you can walk*.
2. **Echo Sight** shows *what happened here*: hidden ways, and what an enemy will do next.
3. **The new power** changes *how you get there*.

Every level asks for two of the three together, never all at once before Level 24.
Loop: explore → discover → solve → encounter → overcome → earn → progress. Secrets always pay, and are never needed.
No streaks that can be lost, no timers that push, no grinding. (A daily gift that waits for the player: see `REWARDS.md`.)

## 8. After your choice

1. A small test room, reached only from a hidden address. Levels 1–13 stay as they are.
2. You try it. If it is not fun, we drop it: nothing else depends on it.
3. Only then Milestone 1.

---

## What was read

- Time shifting as level design: [Game Developer on *Titanfall 2*](https://gamedeveloper.com/design/the-idea-for-i-titanfall-2-i-s-most-iconic-level-predates-the-series-itself), [Vice, behind the scenes](https://www.vice.com/en/article/a-behind-the-scenes-look-at-the-best-mission-in-titanfall-2). Each age was its own map, and it took longer than anything else in that game.
- Time tied to movement, and a copy that repeats you: [*Braid*](https://en.wikipedia.org/wiki/Braid_(video_game)), [record-and-replay games](https://thinkygames.com/lists/latest-record-and-replay-games/)
- Bending paths and turning worlds: [*Klonoa*](https://wikipedia.com/wiki/Klonoa:_Door_to_Phantomile), [how *Fez* works](https://veeenu.github.io/blog/fez-world)
- Rewinding one object: [preview of *Tears of the Kingdom*](https://techcrunch.com/2023/04/26/the-legend-of-zelda-tears-in-the-kingdom-preview), [developers on its abilities](https://www.zeldadungeon.net/tears-of-the-kingdom-developers-discuss-new-abilities-and-multiplicative-gameplay/)
- Movement and fighting in one rhythm: [*Prince of Persia: The Lost Crown*](https://www.gamesradar.com/prince-of-persia-the-lost-crowns-game-director-kept-singing-at-his-developers-to-make-sure-the-combat-and-platforming-followed-the-same-rhythm)
- Leaping off enemies: [*Ori*, abilities](https://pcgamer.com/all-ori-and-the-will-of-the-wisps-abilities-best-skills-map)
- Changing "up" in our physics tool: [Rapier guide](https://rapier.rs/docs/user_guides/javascript/character_controller_up_vector)

The pages were read through search results, not in full. These games are used for ideas only: no art, names or levels are copied.
