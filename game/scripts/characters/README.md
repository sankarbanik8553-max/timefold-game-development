# Character models

How the nine character GLBs are made from a full-body reference picture (`game/branding/characters/`).

1. Picture to 3D (Meshy image-to-3d, standard, 4K PBR, A-pose, image enhancement off): about 1.3 million triangles.
2. `slim.mjs RAW.glb SLIM.glb HEIGHT`: about 26,000 triangles, 11,000 of them for the head.
3. Meshy auto-rig on the slim model.
4. `bake.py RAW.glb RIGGED.glb OUT/NAME REFERENCE.jpg`: a new texture layout with extra room for the face, the full detail baked onto the slim model, and the skin tone brought back to the reference.
5. `finish.mjs RIGGED.glb OUT.glb HEIGHT OUT/NAME clip=file.glb:steady ...`: welds everything from the jaw up to the head bone (this is what stops the face from coming apart when the head turns), copies the shared clips onto the skeleton, keeps the head level (`steady` 0..1), puts the soles on the floor and builds the jump from still poses.
6. `moves.mjs CHAR IN.glb OUT.glb`: replaces the shared idle with the hero's own stance and adds `power`, their signature move. Both are written as poses in `poses.mjs`; the feet stay planted.

Clips used (the idle ones only until step 6): idle 246 (Aaron, Aerin, Nyra, Vexa, Darius) or 251 (Kael, Solaris, Orion, Lyra) `:0.85`; walk = the auto-rig's own `:0.7`; run 539 "Run Fast 2" `:0.8`; talk 313 `:0.7`; jump = `@0~run~0.66|0.3~run~0.72|0.62~jump13~0|1.3~jump13~0.02`.

Needs, outside the game's own packages: `@gltf-transform/core`, `extensions`, `functions` 4, `meshoptimizer`, `sharp`, `three`; Python `numpy`, `scipy`, `opencv-python`, `xatlas`, `open3d`.
