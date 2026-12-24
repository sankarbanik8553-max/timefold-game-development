# Meshy character generation

> **2026-12-23: all nine characters were made again** from new realistic reference pictures (Nano Banana Pro). Faces are now fully attached to the head, posture is upright, and all nine have idle, walk, run, jump and talk. Pipeline: `game/scripts/characters/README.md`. Task IDs and the 327 credits spent: `game/docs/ASSET_MANIFEST.md`. `tests/models.test.ts` checks that every face is one piece with the head. Everything below describes the **earlier** models and is kept as a record.

## Earlier models — Solaris, Vexa, Orion, Lyra, Darius

The five new characters were turned into rigged, animated 3D models with **Meshy** (meshy-cli 0.4.0). Every model below was really generated; the task IDs are listed so each one can be found again in the Meshy account. Raw downloads (reference images, previews, the separate idle and talk GLBs) are in `meshy_output/`, which git ignores.

## Pipeline (per character)

| Step | Meshy task | Settings | Credits |
|---|---|---|---|
| 1. Full-body reference | image-to-image (nano-banana-pro) | from the character's painted portrait; full body, A-pose, plain background | 9 |
| 2. 3D model | image-to-3d | `--model-type smart-topology --target-polycount 15000 --should-texture true --enable-pbr true --texture-resolution 2k --pose-mode a-pose` | 15 |
| 3. Rig | rigging | `--height-meters 1.7` | 5 |
| 4. Idle | animate | action 0 "Idle" | 3 |
| 5. Talk | animate | action 313 "Talk with Hands Open" | 3 |

**Total spent: 175 Meshy credits** (5 × 35).

## Web optimisation (gltf-transform 4)

The idle GLB is the base. The talk clip's channels are copied onto the same skeleton by bone name, giving one file with two clips, `idle` and `talk`. Root X/Z movement is pinned so the character stays on the plinth. Then resample, dedup and prune are run, and textures are re-encoded as WebP, 1024 px, quality 82.

| File | Size | Triangles | Joints | Clips |
|---|---|---|---|---|
| public/models/characters/solaris.glb | 1.24 MB | 15,778 | 24 | idle, talk |
| public/models/characters/vexa.glb | 1.17 MB | 15,538 | 24 | idle, talk |
| public/models/characters/orion.glb | 1.37 MB | 15,720 | 24 | idle, talk |
| public/models/characters/lyra.glb | 1.25 MB | 13,648 | 24 | idle, talk |
| public/models/characters/darius.glb | 1.41 MB | 15,807 | 24 | idle, talk |

The original four characters (aaron, aerin, kael, nyra) were copied unchanged from the game project. They have the clips idle, walk, run and jump, but no talk clip.

## Task IDs

| Character | Reference | Model | Rig | Idle | Talk |
|---|---|---|---|---|---|
| Solaris | 01a286d4-a283-76d9-8c9c-264c1c04e029 | 01a286d5-a4dc-77cd-b5fe-7faf47816005 | 01a286d8-0ab4-718b-8c1d-a0de9887a02f | 01a286d8-654c-74bb-a824-a38c73a0be04 | 01a286d8-8c4a-7198-b2bc-d71555c04b67 |
| Vexa | 01a286d4-a884-7117-8c0f-56ee5c9ac9b3 | 01a286d5-a4a5-7480-a9d7-f7942498cb8e | 01a286d8-0ab2-72e7-ad21-376a0a374f6a | 01a286d8-6599-76c5-a4d6-52c30cf06ec7 | 01a286d8-8ccf-77bc-aadb-3ee802b7674a |
| Orion | 01a286d4-ae2d-7624-9e15-976b29609e06 | 01a286d5-a513-728b-95d9-83522f1fcfdf | 01a286d8-0ab1-70f1-b860-bffcdb174035 | 01a286d8-654c-7414-98a3-729d52d2c5e9 | 01a286d8-8c72-7552-8130-d1eddbee9af0 |
| Lyra | 01a286d4-b3ed-77ae-9dec-dd7ffe649601 | 01a286d5-a502-7195-a17b-9cff940c0c82 | 01a286d8-0a7d-72f9-a8ec-764e56445ff6 | 01a286d8-65b7-7030-adc9-4ca4ddffc222 | 01a286d8-8cb4-7593-97fb-98e724cd359b |
| Darius | 01a286d4-ba95-7100-be9a-4704c28d8456 | 01a286d5-a484-708f-a4c3-0b9134abef8b | 01a286d8-0abc-7091-97b5-0cb7f2d717ea | 01a286d8-65fb-70a4-9b8e-547ea1b3205b | 01a286d8-8c76-7031-a4e1-16e9148e3b45 |

## Known limits

- **No lip sync.** The "talk" clip is a body and hand gesture animation; the faces do not move their mouths.
- **Not in the game yet.** These models are on the website only. They have not been added to the game build.
