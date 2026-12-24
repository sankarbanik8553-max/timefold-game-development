# Character Bible

Only the four approved characters exist. No new playable characters may be added without approval.

| | Aaron | Aerin | Kael | Nyra |
|---|---|---|---|---|
| Title | The Time Explorer | The Nature Keeper | The Time Walker | The Engineer |
| Role | Main protagonist | Nature support | Time specialist | Tech specialist |
| Abilities | Time Shift, Echo Sight | Nature Manipulation (vines, paths, restore) | Temporal Control (slow, stabilise) | Technology Manipulation (machines, energy) |
| Unlock | From the start | Level 3 (Ancient Forest) | Level 6 (Sunken Ruins) | Level 10 (Abandoned City) |
| Look (reference) | Dark spiky hair, red scarf, teal jacket, brown strap/bag, cyan wrist Time Core | Long brown hair, leaf crown, green cloak | Silver hair, dark hooded coat, purple crystal | Brown hair, goggles + headphones, yellow jacket |
| Colour key | teal / red | green | purple | gold/yellow |

## Aaron — implementation notes (Milestone 1)
- Procedural model `src/characters/AaronModel.ts`: rounded primitives, physically based materials
  (cloth sheen on jacket/scarf/pants, clearcoat leather boots, soft skin, glossy eyes), emissive wrist
  core with a point light that pulses on Time Shift.
- Procedural idle/run/jump/fall animation; scarf tail flutters with speed.
- Placeholder until an authored rigged GLB replaces it (same public API: `root`, `setFacing`, `animate`, `setCorePulse`).

## Data
`src/config/characters.ts` holds names, titles, colours, abilities and unlock levels; `tests/spec.test.ts`
asserts the roster and recruitment levels.

## Milestone 3 — all four playable
- Models: `src/characters/CharacterModel.ts` builds the three companions from the same rig as Aaron
  (`AaronModel` is now a subclass): Aerin — leaf circlet, long hair, moss cloak, leaf gem; Kael — swept
  silver hair, purple long coat, gold Chronari pauldron and wrist rings, violet gem; Nyra — goggles, hair bun,
  orange/gold work jacket, tool belt, backpack, power gauntlet.
  Known gaps vs. the reference: Nyra has no headphones yet, Kael's coat has no hood, Aerin's cloak no hood.
  All procedural placeholders until authored GLBs exist.
- Abilities (Q / ✦ / Y; colour = HUD + effects):
  | | Ability | In game | Colour |
  |---|---|---|---|
  | Aaron | Time Shift (T) + Echo Sight (Q) | era swap; 8 s reveal | cyan / pale violet |
  | Aerin | Nature Manipulation — **Grow** | a dormant vine seed grows into a bridge or steps (never inside the player) | green `#7dff8a` |
  | Kael | Temporal Control — **Hold** | 6 s field, radius 9 m: unstable stones stay solid, lifts run at 25 % | violet `#b07bff` |
  | Nyra | Technology Manipulation — **Spark** | repairs a Chronari generator; its gate opens | amber `#ffa53a` |
- Time Shift belongs to Aaron only; companions are told so instead of failing silently.
- Switching rules (spec §8) live in `src/characters/CharacterRoster.ts`, unit-tested in `tests/characters.test.ts`.

## Portraits (2026-12-17, user request: "Make a good realistic character profile")
- Painted, semi-realistic head-and-shoulders portraits for all four, generated with ElevenLabs from the
  "Look" row above, one take each (676 credits): `public/ui/portraits/*.jpg`. Used in the HUD profile
  card and the Character Select cards; the old SVG portraits remain underneath as the fallback.
- They match the reference looks, and close two gaps the 3D models still have: Kael and Aerin wear hoods,
  Nyra has her headphones. The in-game models are still procedural placeholders and look simpler.

## 3D model style (2026-12-17)
The in-game models keep the original box style: box heads with square eyes, box hair and accessories
(`src/characters/CharacterModel.ts`). A portrait-matched rebuild and drawn faces were tried and withdrawn at
the user's request; the painted portraits are used only in the HUD and Character Select.

## Character styles
- **Sculpted** (default, every launch): rigged, textured Meshy models built from realistic full-body reference pictures (`branding/characters/`), with walk/run/jump/talk animation, a standing pose of their own and a signature move shown when they use their power.
- **Classic box** (Settings → Characters): the procedural box models. The choice lasts for the current
  browser/app session only (sessionStorage); every new launch shows the sculpted characters first again.
  Saves from before this change (save v1) are moved to Sculpted.
- Both are drawn 1.2× larger than the collision capsule (visual only).
