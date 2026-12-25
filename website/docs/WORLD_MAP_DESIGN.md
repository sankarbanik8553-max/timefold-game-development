# World map design

## Art
- `public/map/world-map.jpg` — 1280×720 painted map of eight floating regions joined by a golden path,
  generated with ElevenLabs (text-free, so live labels and markers can sit on top). Layout follows the
  user's reference image (`docs/world-map-reference.png`): forest bottom-left, ruins bottom-centre,
  crystal canyons right, city upper-right, caverns centre, peaks left, Time Lab top-right,
  Final Timeline top-left, Chrono Engine citadel top-centre.
- `public/regions/*.jpg` — one 960×540 illustration per region for the info panel and chapter cards.
- All interactive elements (labels, markers, path, buttons) are HTML/SVG, not baked into the art.

## Coordinate space
Everything is placed in map pixels (1280×720) in `src/data/regions.ts` and `src/data/levels.ts`.
The map layer is one transformed element; markers and labels move with it.

## Markers
Numbered circles on the path, coloured by region. States:

| State | Look | Milestone |
|---|---|---|
| available (built) | region colour, glowing ring | 1 |
| comingSoon | muted, solid outline | 1 |
| planned | dark, dashed outline | 1 |
| completed | check badge | 2 (needs saved progress) |
| current | pulsing cyan ring | 2 |
| locked | lock badge | 2 |

Markers counter-scale when the map is zoomed out so they stay tappable (≥ 22 px on a phone — tested).
Region labels shrink back at high zoom so they do not cover the art.

## Path
SVG over the art. Segments between built levels are solid flowing gold; future segments are dashed.

## Interactions
- Drag (mouse/touch, 6 px threshold so taps still register), pinch, wheel, + / − / fit buttons.
- Tap a region label → map flies to the region, panel shows region details and level chips.
- Tap a marker → map flies to it, panel shows the level card.
- Panel Back goes level → region → world. Browser Back works (hash routes).
- Sound is on by default: short UI sounds and the lobby music, which starts after the title screen. Settings turns it off.

## Motion
Flowing path, pulsing markers, drifting light motes, panel rise. All turned off under
`prefers-reduced-motion`. No video is used on the map.

## The map in 3D (2026-12-25)

The map page shows a real landscape (three.js, `src/components/world-map/`):

- `mapLand.ts`: ground, clouds and lake. The ground is a height field worn by simulated rain (`scripts/map/bake.py`), covered with the game's own scanned rock, grass, snow and paving.
- `mapSights.ts`: what stands and moves on each land.
- `MapStage.ts`: camera, light, roads, and the level buttons pinned to the ground. Panning still comes from `usePanZoom`.

| Chapter | Land | Live effects |
|---|---|---|
| 1 Ancient Forest | dense wood, mossy arches | fireflies, morning mist, birds, waterfalls |
| 2 Sunken Ruins | lake with temple, arches, colonnade | moving water, mist, waterfalls, birds |
| 3 Crystal Canyons | purple cliffs, quartz clusters | rising sparks, soft crystal light |
| 4 Abandoned City | ruined houses, towers | chimney smoke, two turning gears, dust |
| 5 Echo Caverns | mountain with a cave mouth | violet mist and crystals |
| 6 Temporal Peaks | snow mountain | blown snow, storm cloud, lightning (off with reduced motion) |
| 7 Time Lab | towers round a time core | turning rings, light beam |
| 8 Final Timeline | broken dark land | dark star, floating stones, embers |

Low graphics: half the ground points, no shadows, fewer clouds, about 30 pictures a second. If WebGL or a file is missing, the painted map (`public/map/world-map.jpg`) is shown as before.

After moving a level or changing the land: `python3 scripts/map/bake.py`, `npm run build`, `node scripts/map/travel.mjs` (the game's travel map), then the tests.
