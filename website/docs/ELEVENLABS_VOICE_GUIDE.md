# Character voices — ElevenLabs

Every hero speaks when tapped, in the lobby and on the Characters page. The lines were written for this project from each hero's own skills and story (`src/characters/CharacterDialogue.ts`): nine words at most, said in this order: introduction, first skill, story, second skill, idle thought, call to play. Aerin, Kael and Nyra have one skill and five lines; the others have six. 51 lines in all.

## Voices (ElevenLabs voice library; AI voices, no real person or existing character imitated)

| Character | Voice ID | Delivery |
|---|---|---|
| Aaron | 6IwYbsNENZgAB1dtBZDp | determined |
| Aerin | Gm4V1CcdBcNIc6ixcwHO | warm, quietly strong |
| Kael | eoNqkziQgzmLZeatERgP | low, cold, controlled |
| Nyra | WtA85syCrJwasGeHGH2p | confident, playful |
| Solaris | njffTqYteVe5GAPw99Od | calm |
| Vexa | ahuwlnygfGOZ2gufNQh7 | soft |
| Orion | wIVKcZbkr7yia2bPb1Hm | excited |
| Lyra | JITGcNVUYCbXs11jyXKa | soft |
| Darius | Ol645cV8c8oxmlCM885c | warm |

- Model `eleven_v4`, one take per hero, cut at the word timings. **1,149 ElevenLabs credits** for all nine.
- Files: `public/audio/characters/<id>/<id>_<key>.mp3`, mono, 44.1 kHz, 96 kbps, −16 LUFS, 1.5 to 3.7 seconds each, 1.7 MB in total.
- Checked by measurement and word timings. Nobody has listened to them yet.
- They replace the first, longer recordings (75 files for five heroes, 2,351.5 credits), which are still in the Git history.

## In the app

- Tap the hero: the next line plays, the words show on one slim line, and the hero acts it out. Naming themselves or a skill, they perform their signature move with its effects; other lines get a talking gesture.
- Choosing a hero on the Characters page makes them introduce themselves.
- With the site's sound off the line is shown and acted, not heard.
