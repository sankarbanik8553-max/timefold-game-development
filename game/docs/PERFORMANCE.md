# Performance: why the game lagged and what keeps it smooth

Written 2026-12-24 after players reported lag. All numbers come from the cloud container (software rendering, no graphics
chip). They compare builds with each other. They are **not** frame rates a phone would show, and no real phone was measured.

## Causes found

| Cause | Evidence | Fix |
|---|---|---|
| Freezes while playing: graphics programs and pictures were prepared the first time an enemy, a power or a fade appeared | Old build: 3 programs in one Level 11 fight; 1 program and 3 large pictures in Level 3 | `src/core/warmUp.ts`: everything is built and drawn once, very small, behind the loading screen |
| Freeze of seconds at the start of a level: the loading screen closed before the graphics work was done | Level 4: 8 frames in the first 8 s (stalls of 2.6 s and 6.8 s) in one run; the Milestone 6 build stalled as well | Loading ends only when the chip reports that all of it is finished: 43 frames in the same 8 s |
| Live blur behind every button and panel | About 13 % of each frame (164 → 143 ms) | On touch screens the glass look is a see-through tint. The blur stays on computers |
| Up to 8 small glow lights worked out for every point on the screen | Counted in the scene | `src/effects/glowLight.ts`: off on Low; crystals keep their own glow |
| A moving-cloud sky drawn behind a painting that hides it | Read in the code | `AncientForest.settle()` stops it once the paintings are up |
| The picture was only made cheaper below 28 frames a second | Read in the code | `src/core/Comfort.ts`, below |
| Asking for game controllers many times a second | Read in the code | Only after one has been plugged in |

## Smooth first, richer when earned (`Comfort`)

What the picture consists of is decided **behind the loading screen** and never changes while he runs. (It used to change in play: shadows and leaves went in the middle of a run, which looked like a fault.)

- Loading screen: some frames are drawn at their real size and timed (`Game.fit`). Over 13 ms: steps are taken, in this order: after-effects → shadows → sharpness 1.25 → half the grass and leaves → sharpness 1.0.
- Low quality starts with every step taken; Medium on a phone starts without after-effects.
- In play, below 48 frames a second for 1.5 s: the picture is drawn 7 % less finely, down to 72 %. Nothing else changes. If that is not enough, the **next** level starts one step lighter.
- 25 s of play at 57 or more: the **next** level starts one step finer or richer.
- A step that was needed is not undone later. The result is kept on the device (`timefold.comfort`).
- `?noadapt` in the address keeps the picture the quality starts with; with `&comfort=0` it is the richest one. For tests and photographs.

## Measured (Low, emulated phone, middle frame time of 5 s of play, lower is better)

| Level | Before (Milestone 6) | Now, as a weak phone starts | Richest picture (earlier run) |
|---|---|---|---|
| 1 | 177 ms | **143 ms** | 341 ms |
| 5 | 146 ms | **110 ms** | 232 ms |
| 11 | 171 ms | **122 ms** | 258 ms |

The full picture costs about twice the old one here, which is why it has to be earned.

## Tests

- `npm run smoke:lag`: plays Levels 3, 8 and 10 and fails if a program is built or a picture uploaded during play, or if live blur returns.
- `tests/comfort.test.ts`: the rules above.

## The snow land

Every pixel of snow pays for its shader, so the lightest picture leaves out the wind ridges and the glitter and takes the
thin edge of the snow from the ripple picture instead of noise. Footprints (140), lumps (170) and puffs (26) come from fixed pools: nothing
is made while playing. The far land gets no contact shadows (they smeared on its slopes). `npm run smoke:lag` also plays Level 21.

## The time change and a calm picture

Measured on the build server (software drawing), Level 20 at phone size; not on a real phone.

| Found | Before | Now |
| --- | --- | --- |
| Browser painting during one time change | 560 ms (119 jobs) | 59 ms (62 jobs) |
| Materials worked out anew in every frame, standing still | 10–17 | 0 |
| The surrounding light | swapped in one frame, halfway | turns gradually in one picture (`EnvBlend`) |
| Things of one age | half see-through, then a jump; fine detail and snow lost | dissolve while solid (`time/dissolve.ts`), detail kept |
| Camera | shaken at each change | still |
| Shadow edges | grid of the wrong sun in snow levels, wrong step up and down in all | grid of the real sun and size |

- `fx-*` layers: only opacity and transform are animated; painted small once. Never animate a shadow, a border or a gradient over the whole screen.
- `calmMaterials` (`core/warmUp.ts`): a material may not be shared by single things and crowds; a crowd gets a twin.
- `scripts/lag-test.mjs` checks both on Levels 8 and 21.

## Fine scenery (2026-12-25)

- Pictures are KTX2: the graphics chip keeps them packed, so 2048 px costs about what 1024 px did before. Never add large `.webp` or `.png` pictures to a level.
- The hero comes first. Detail is spent on the ground and trees, contrast on him: worn calm path, no litter or twigs on the three paths, haze from just behind the road, softer pictures further back (`soft` in `foliage.ts`), a light that goes with him (`stage` in `characterDepth.ts`) and a soft shadow under his feet.
- `tests/forestFloor.test.ts` keeps the ground flat under his feet and the path clear.


## The 3D world map (website)

- One ground, crowds drawn in one go, no shadows worked out while you look: they are baked into the pictures in `website/public/map/`.
- `stageQuality()` picks Low, Medium or High from the device; Low draws at normal sharpness with fewer clouds, trees and sparks.
- With calm motion the land is drawn only when the view moves. The painted map stays as the fallback when 3D is not there.
- The travel map in the game is one still picture of this land, so it costs nothing extra while playing.
- Not measured on a real phone yet.
