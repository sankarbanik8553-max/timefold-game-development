# TIMEFOLD — World Map website

The interactive world map and Characters section for TIMEFOLD.
React 19 + TypeScript + Vite. No backend, no accounts.

**Status:** map Milestone 1 of 5 and Characters Milestone 1 of 7 — see `docs/DEVELOPMENT_STATUS.md`.

## Run it

```bash
npm install
npm run dev        # local dev server (http://localhost:5173)
npm test           # unit tests (Vitest)
npm run build      # type-check + production build into dist/
npm run e2e        # end-to-end tests on the built site (needs Playwright + Chromium)
npm run preview    # serve dist/ locally
```

## Deploy

`dist/` is a plain static site with relative paths and hash routes (`#/map/region/time-lab`),
so it runs from any static host or sub-folder: Netlify, Vercel, GitHub Pages, itch.io (HTML upload),
or any web server. Upload the contents of `dist/`. Nothing has been deployed publicly yet.

## Docs

| File | What it covers |
|---|---|
| docs/WORLD_MAP_DESIGN.md | Map layout, markers, states, interactions, art |
| docs/LEVEL_STRUCTURE.md | The 8 regions and 50 levels, and what is built |
| docs/CHARACTER_SELECTION_DESIGN.md | Characters section: layout, components, open questions |
| docs/CHARACTER_BIBLE.md | The nine characters: tiers, recruitment, skills |
| docs/RUBY_SYSTEM_DESIGN.md | Rubies and recruitment rules |
| docs/CHARACTER_ASSET_MANIFEST.md | Character portraits, icons, models and voice status |
| docs/CHARACTER_DIRECTORY.md | Old plan, superseded |
| docs/TECHNICAL_ARCHITECTURE.md | Code structure, data model, routing, storage plan |
| docs/DEVELOPMENT_STATUS.md | Milestones, what is done, known issues |
| docs/TESTING_CHECKLIST.md | Automated and manual tests, with last results |
| docs/ASSET_MANIFEST.md | Every image and sound, its source and checksum |
