# Movement and dimension test room

A separate room to try three movement systems and the second dimension before they go into any level. **Levels 1–13 do not use any of this.**
Everything is made from assets the game already had and from code. No credits were spent.

- Open it: `?level=fold` behind the game's address (`npm run dev`, then `http://localhost:5173/?level=fold`).
- Own code: `src/prototype/`. Own save slot: `proto-movement`. The game's save (`slot1`) is read for the settings only and never written.
- Outside that folder only `src/main.ts` knows it (one branch that loads it when asked for).
- The pause panel has "Go to part" to jump to any of the six parts.

## Controls: no new buttons

| Move | Keyboard | Touch |
|---|---|---|
| Change path (near, middle, far) | W / S or up / down | stick up / down |
| Wall-run, ledge-grab | jump at a wall and keep pushing | the same |
| Run along a rune wall | far path, jump beside it | the same |
| Air dash | jump again in the air | tap jump again |
| Glide | keep jump held while falling | the same |
| Fold, unfold, portals, planting | E | hand button |
| Time Shift / Echo Sight / attack | T / Q / F | as in the levels |

A lane change needs a clear push up or down (more up than sideways), and one push is one step.

## The three systems

- **Three Paths.** Enemies, their shots, pickups and walls all belong to a path. An attack only reaches its own path. Enemies follow the player to
  another path after 0.9 s, so stepping aside is a real dodge.
- **Sky Moves.** Learned one after another at waystones. The dash leaves a cyan trail for a moment, the scarf opens for the glide.
- **The Fold.** A stretch of land folds in on itself and the two shores meet. Used as: a way over a chasm, a weapon (enemies on the crease are
  folded away), a link between both worlds, and a fold that opens again after 7 seconds.

## The Underfold: how it differs

A pale world of unbuilt streets, wire outlines and slow clockwork, with a little less gravity. Same places as Aetheria, other history.

| | Aetheria | The Underfold |
|---|---|---|
| Time Shift | turns the whole place to its past | the world has no past. It only makes **broken pieces** whole, for 9 s. The Time Core reads `NO PAST`, `MEND` or `WHOLE` |
| Echo Sight | shows what was, and false walls | the button reads `WHAT IF`: roads that could have been are solid while it lasts |
| The Fold | joins two shores | the same fold exists in both worlds: closing it here closes it there |

Linked places: a seed planted in Aetheria is already a tree in the Underfold; a fold stone that is cracked in Aetheria still works on the other side.
A portal leads to the same spot in the other world, and its picture shows that world.

## Tests

- `npx vitest run tests/prototype.test.ts`: 29 tests, among them a simulated player that finishes the whole room.
- `npm run smoke:fold` (after `npm run build`): keyboard, both worlds with saving and reloading, and touch, in a real browser.

## Known limits

- It uses its own simple box collisions, not the physics engine of the levels. Bringing the moves into levels means connecting them to that engine.
- Aaron has no own animations for the new moves: his body is tilted and his arms aimed in code. Proper clips would be a paid asset.
- Borrowed sounds and music. The Underfold's scenery is simple shapes.
- Weapon skills, guard, Past Self and other heroes are left out of the room.
- Not tried on a real phone. No person has judged difficulty or feel yet.
