# Open test place: design

Approved by the owner in chat (control picture, open place first, then Levels 1–13 rebuilt chapter by chapter).

**Why.** Moving along one road to a goal is common. The owner wants free movement, a free camera, flight in
some levels, a new portal and one idea that stands out. That idea is **folding the world yourself**.

**What it is.** `?level=open`: a separate place with its own code (`src/open/`) and its own save slot
(`open-place`). Levels 1–13, their saves and the first test room (`?level=fold`) are not changed. Existing
assets only, no credits.

| Part | What the player does |
|---|---|
| Move | Any direction, free camera, run, jump, dash, guard, lock on |
| Fold | Look at a far place, press Fold: the land in between rolls up overhead and the place joins on in front. Walk over the seam. Enemies on the rolled-up land are out of the fight |
| Three goals, any order | The broken bridge (fold its halves together), the ring of stones (enemies from all sides), the high garden (fold up a cliff; its light wakes only in the past) |
| Sky | When all three shine, a column of light lifts Aaron. The scarf opens into wings. Three lights on floating islands open the gate |
| Portal | A paper tear that shows the other world live. Fly through: no loading screen. The Underfold is on the other side |

**Approaches considered.** (1) Free movement inside the finished levels: they are built like a stage, one side
is empty. (2) An open place first, then the levels (chosen). (3) All levels at once: nothing to try for a long time.

**How the fold works.** All rules use the flat land. A fold is a line across it: whoever steps over the seam is
moved by one vector (length and height). The picture is bent on the graphics chip by one shared matrix read by
every material (`foldShader.ts`), so no scenery is rebuilt and any place can be folded.

**Enemies.** The approved brains (`EnemyAI`) stay. Each enemy thinks along its own line to the player; that line
turns with it, and enemies that wait their turn spread around the player.

**Not in this test.** New character clips (the rig has none for flying; the body is posed in code), wall-running
and gliding from the first room, story, new sounds or music.
