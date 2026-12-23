# Technical architecture

React 19 · TypeScript (strict) · Vite 8 · Vitest · Playwright (e2e, not a dependency).
No backend, no login. Storage (Milestone 2+) will be IndexedDB in the visitor's browser.

```
src/
  main.tsx, App.tsx               entry; route → page
  data/        types.ts           Region, Level, Rect, Point, DevStatus
               regions.ts         8 regions, label/focus rects, art paths, helpers
               levels.ts          50 marker positions + details for built levels
  characters/  CharacterData, CharacterRegistry, CharacterUnlockSystem (pure, tested)
  utils/       router.ts          hash routes: #/map, #/map/region/<id>, #/map/level/<n>, #/characters/<id>, #/<page>
               usePanZoom.ts      drag / pinch / wheel / animated focus, click suppression after drag
  services/    progression/levelState.ts   marker state from dev status (+ progress later)
               audio/sfx.ts       sound on/off (localStorage), UI sounds
               audio/lobbyMusic.ts lobby music: two players that cross-fade
  components/  world-map/WorldMap.tsx      art, path SVG, labels, markers, controls
               panels/InfoPanel.tsx        world / region / level / missing panels
               panels/InfoPanel.tsx      map side panel: progress, region list, legend, region and level facts
               navigation/NavBar.tsx, icons.tsx
               characters/                 Characters section (see CHARACTER_SELECTION_DESIGN.md)
  pages/       MapPage, ChaptersPage, ComingSoonPage, SettingsPage
  styles/characters.css           Characters section layout
  styles/global.css               design tokens, layout, states, breakpoints (1000 / 760 px)
tests/        data, levelState, router, characters (Vitest)
scripts/e2e.mjs                   Playwright run against `vite preview` of dist/
```

## Principles
- Data is separate from components: adding a level detail or moving a marker is a data edit.
- `LEVELS` throws at load if it does not have exactly 50 entries.
- Marker state is a pure function so Milestone 2 only has to supply a progress record.
- Relative `base` and hash routing → the build works from any static host or sub-folder.

## Storage plan
| Data | Where | Milestone |
|---|---|---|
| Sound on/off | localStorage `timefold-site:sound` | 1 |
| Player progress | IndexedDB | 2 |
| Characters + portraits | IndexedDB | 3 |
| Export / import | JSON file | 4 |
