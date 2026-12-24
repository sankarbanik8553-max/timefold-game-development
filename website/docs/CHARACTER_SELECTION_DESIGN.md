# Character selection — design (Characters section)

> **Superseded on 2026-12-24.** The page was rebuilt without tabs, voice buttons and view buttons; see `DEVELOPMENT_STATUS.md`, "Heroes that act and speak". This is the first design, kept for reference.

Route: `#/characters` (defaults to Aaron) and `#/characters/<id>`. An unknown id falls back to Aaron.
Status: **Milestone 1 of 7 done** — interface and data for all nine characters. No 3D, voice or saving yet.

## Layout
| Area | Desktop (>1200 px) | 760–1200 px | Phone (<760 px) |
|---|---|---|---|
| Roster + filters + Ruby card | left column | left column | first |
| Showcase (stage) | centre | right of roster | after roster; scrolled into view when a card is tapped |
| Details (tabs + recruitment) | right column | full width below | last |

- **Roster:** 3-column card grid (portrait, name, tier-coloured stripe, status). Status is one of "Owned",
  "Joins Lv N", "Free · Lv 15" or a Ruby price. Filters: All, Owned, Locked, Ultra Powerful, Powerful,
  Moderate, Basic, Story (Story added for the original four — see open questions).
- **Showcase:** painted portrait in a glowing ring on a stage with prev / next arrows (wrap around), name,
  title, tier. A status line says honestly where the 3D model stands. View modes (Default, Combat,
  Ability, Turntable) and Play Voice are shown **disabled** with a tooltip naming the milestone that
  brings them. The portrait is not presented as 3D.
- **Details:** portrait, name, title, tier and cost badges; tabs Overview (description, Element / Role /
  Tier / Recruitment / In-the-game table, core skills), Skills, Story, Voice Lines (voice direction and
  the 14 dialogue categories, all "Not written yet").
- **Recruitment box:** owned → "Owned". Story companion → "Free — joins through the story in Level N".
  Ruby character → wallet ("Wallet opens at Level 12" for now), cost, **disabled** Unlock button with the
  reason from `BLOCK_TEXT`, and a "How to obtain Rubies" list.
- **Ruby Recruitment card** under the roster explains Rubies; a note says this is a new player's view.

## Code
```
src/characters/CharacterData.ts         types, tiers, 14 voice categories, RUBY_INTRO_LEVEL = 12
src/characters/CharacterRegistry.ts     the nine records (single source of truth), characterById, neighbour
src/characters/CharacterUnlockSystem.ts pure rules: isOwned, canRecruit, recruitWithRubies, filters, card status
src/components/characters/              CharacterScreen, CharacterRoster, CharacterCard, CharacterViewer,
                                        CharacterDetails, CharacterSkills, CharacterStory,
                                        CharacterVoiceLines, CharacterRecruitment, TierBadge (+ Ruby)
src/styles/characters.css               layout and breakpoints (1200 / 760 px)
```
No character data is hard-coded in components; adding a character means adding one record.
`CharacterManager.ts`, `CharacterVoiceManager.ts` and `CharacterModelLoader.ts` from the brief are not
created yet: they belong to Milestones 6, 5 and 2 and would be empty now.

## Open questions for you
1. The original four have no tier in the brief. They are shown as **"Story Companion"** with their own
   filter. Say if they should carry a power tier instead.
2. Darius joining at **Level 15** is the brief's proposal; it is marked provisional in the data.
3. Should Ruby characters show anything about where they come from in the story before Level 12?
