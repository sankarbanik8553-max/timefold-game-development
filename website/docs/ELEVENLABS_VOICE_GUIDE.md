# Character voices — ElevenLabs

Dialogue was written for this project from each character's abilities and story, in `src/characters/CharacterDialogue.ts`: 15 lines per character. That is one line for each of the 14 voice categories, with two lines for "Ability activation", one per skill. The ability lines name only the character's own two skills.

## Voices (ElevenLabs voice library; AI voices, no real person or existing character imitated)

| Character | Voice | Voice ID | Delivery tag | Take length | Credits |
|---|---|---|---|---|---|
| Solaris | Alan Ace – Deep Cinematic Narrator | njffTqYteVe5GAPw99Od | [calmly] | 68.7 s | 501.5 |
| Vexa | Moriana – Dark, Seductive, Dangerous | ahuwlnygfGOZ2gufNQh7 | [softly] | 49.4 s | 407.5 |
| Orion | Chrisva / "Chris" – Animated and Vivacious (young male) | wIVKcZbkr7yia2bPb1Hm | [excited] | 56.5 s | 454 |
| Lyra | Lyra – Youthful & Articulate | JITGcNVUYCbXs11jyXKa | [softly] | 70.5 s | 493.5 |
| Darius | Finn – Adventurous Young Soul | Ol645cV8c8oxmlCM885c | [warmly] | 62.2 s | 495 |

- Model: `eleven_v4`.
- One take per character: all 15 lines in a single generation, separated by `[long pause]`.
- **Total: 2,351.5 ElevenLabs credits** for speech. The one transcription used to check Orion's timings cost 0 credits.

## Splitting into per-line files

Each take was cut into 15 files: `public/audio/characters/<id>/<id>_<key>.mp3` (mono, 44.1 kHz, 96 kbps, loudness-normalised to −16 LUFS, leading and trailing silence trimmed). That makes 75 files, 3.1 MB in total.

How the cut points were found:

- **Solaris, Lyra, Darius:** silence detection. The 14 pauses between lines are clearly the longest gaps (about 1 s or more), and each segment's length matches its text length.
- **Vexa and Orion:** some of their pauses inside a line were longer than the pauses between lines, so silence detection alone cut in the wrong places. Their cuts use word-level timestamps instead. Vexa's come from the speech generation's own alignment; Orion's come from an ElevenLabs Scribe transcription of the take. The cuts sit in the gap at each `[long pause]` tag.

## On the website

- Opening a character profile makes the character introduce themselves: the 3D model switches to its talk clip and a subtitle appears. Audio plays when site sound is on.
- Sound is off by default, so the subtitle then says "press Play Voice to hear …". Pressing **Play Voice** always plays aloud: first the intro, then random profile lines. The same button stops the line.
- The **Voice Lines** tab lists all 15 lines with play buttons.
- Aaron, Aerin, Kael and Nyra have no recorded lines yet, so their Play Voice button is disabled and says so.
