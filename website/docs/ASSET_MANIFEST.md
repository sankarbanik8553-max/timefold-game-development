# Asset manifest

All art and sound were generated with ElevenLabs (AI-generated) in this project's flow.
The only videos are the two title screen clips (last section); all other animation is CSS/SVG in code.

## Images (model gpt-image-2.5, 16:9, 95 credits each)
| File | Size | ElevenLabs generation | sha256 (first 16) |
|---|---|---|---|
| public/map/world-map.jpg | 1280×720 | UHTk2Dx3fMBr6elLAti7 | 1b1c7fac2e786401 |
| public/regions/ancient-forest.jpg | 960×540 | TWNlpVwTrRrceoa2zRVo | 3126f5945a0487d8 |
| public/regions/sunken-ruins.jpg | 960×540 | bzo1Ifnqs0qgU6SLcOTi | 4d843ac3a56cb4d5 |
| public/regions/crystal-canyons.jpg | 960×540 | ruc6CgDBXpcs42NG8MAi | adf4ac23d714a18f |
| public/regions/abandoned-city.jpg | 960×540 | 3HmHztEiQilEugrn1h7Z | 3c9a145dcbd819ea |
| public/regions/echo-caverns.jpg | 960×540 | 3kceyoWhpwbh13wVwRVk | e294bb7d7f93a790 |
| public/regions/temporal-peaks.jpg | 960×540 | dtABRJ8GCElvHhFzy0iV | 487ae18a506fbbe0 |
| public/regions/time-lab.jpg | 960×540 | 9Qkv7fLwQ1UTaLmZAUuw | 456a5b1e90b9872a |
| public/regions/final-timeline.jpg | 960×540 | ISeVCb6q7prlSIiSMfN8 | d2837970ab7f4e7f |

## Sounds (eleven_text_to_sound_v3, ~8 credits each)
Trimmed of silence, mono 96 kbps, peaks normalised to about −4 dB (lobby music: stereo, 112 kbps, −18.4 LUFS).
| File | Use | ElevenLabs generation | Length |
|---|---|---|---|
| public/audio/tap.mp3 | buttons, nav | aKuBvF269zxAMEn0A2ja | 0.21 s |
| public/audio/region.mp3 | region selected | iC5evjXBHGnlA7jXCZ8o | 1.23 s |
| public/audio/level.mp3 | built level selected | dckvZjSFyfXayrbALEUr | 0.52 s |
| public/audio/locked.mp3 | unbuilt level selected | ZEVT3aZWBzo4siGppXvH | 0.34 s |
| public/audio/panel.mp3 | panel opens | iHGN8SIdAXOf1CT8P4Lu | 0.57 s |
| public/audio/zoom.mp3 | zoom buttons | mb7AnQeHDsGSgKuz7SeF | 0.81 s |
| public/audio/lobby-theme.mp3 | lobby music (loops with a cross-fade) | flow `Nn8sL3gJIZ56SCx1Athn`, `eleven_music_v2_5`, second of two takes | 90 s |

## Reference
`docs/world-map-reference.png` — the user's reference image (layout guide only, not shipped).

Credits this milestone: about 857 (images) + 56 (sounds) ≈ 913.

## Panel ornaments (added after Milestone 1 review)
Generated with ElevenLabs on pure black, then sliced and converted to transparent PNG
(black → alpha) with a script; emblems cut to circles.

| Output | Source generation | Model | Credits |
|---|---|---|---|
| public/ui/icons/{region,objective,puzzle,abilities,collectibles,rewards,completion,journey,regions}.png (96 px) | vnhViSRRWJhQxxBqPuUc (3×3 sheet) | gpt-image-2 | ~164 |
| public/ui/emblems/{8 regions, chrono-engine}.png (128 px) | UMebm4AZXYflpWUk9DBb (3×3 sheet) | gpt-image-2 | ~164 |
| src/assets/ui/corner.png (panel corner, used twice rotated) | xtZsflJSFjfVT8HTwJBt | gpt-image-2.5-sunburst | ~169 |
| src/assets/ui/divider.png (heading rule) | mihyHJ7f1f1gdCyQuMSr | gpt-image-2.5-sunburst | ~95 |
| src/assets/ui/panel-texture.jpg (star-chart panel background) | VEtMF8l7OoY2prUxrNfj | gpt-image-2.5-sunburst | ~95 |

Subtotal ≈ 687 credits. Running total for the website ≈ 1,600.

## Characters section
See `CHARACTER_ASSET_MANIFEST.md`: 5 portraits and a skill-icon sheet, ≈1,008 credits.
Running total for the website ≈ 2,600.

## Logo and app icon (2026-12-18)
| Output | Source | Model | Credits |
|---|---|---|---|
| public/ui/timefold-wordmark.webp (900×196, see-through) — TIMEFOLD with a broken clock for the O, on the title screen | made by `game/scripts/make-logo.py`; sources in `game/docs/ASSET_MANIFEST.md` | Nano Banana Pro + Saira Condensed | — |
| public/icons/app-icon-{1024.jpg,512,192,180,48,32.png} and public/ui/timefold-emblem.webp — Aaron with the wordmark (favicon sizes: his face only) | made by `game/scripts/make-logo.py` | Nano Banana Pro through ElevenLabs | — |

Running total for the website ≈ 3,620.

## Lobby, title screen and menu icons (2026-12-23)
ElevenLabs flow `U0zfK4c4RupqmAQ5eGVM`, 833 credits in all.
| File | Made from | Credits |
|---|---|---|
| `public/ui/loading/title-hero.webp` (Aaron, cut out) | key art `OA2qUZs8KXyRt6wCVHmG` (`gpt-image-2.5-sunburst`, also the game's loading screen) through `birefnet-v2-bg-removal`, generation `A47uCGejog4NFim8K3rD` | 433 + 30 |
| `public/ui/loading/title-back.webp` | the same key art with Aaron's area blurred out in Python, so he can move over it | – |
| `public/ui/lobby-bg.webp` (first version, replaced below) | `gpt-image-2`, generation `jkJ54XBs4Hw3TjLXjCG8` | 185 |
| `public/ui/menu/*.webp` (9 icons, 6 badges, 112 px) | one sheet, `gpt-image-2`, generation `uuCGvIIBJ3sSp8Sy9R8s`, cut apart in Python | 185 |

## Mission icons (2026-12-23)
Same flow, one sheet: `gpt-image-2`, generation `L6awhPsNmFhPVSMKxHfE`, 185 credits. Seven of its eight icons are used, cut apart in Python (128 px):
`public/ui/menu/{missions,star,star-explorer,star-unbroken,star-racer,rank,rank-top}.webp` and `game/public/ui/star.webp`.

## Title animation and the furnished lobby (2026-12-23)
ElevenLabs flow `Nn8sL3gJIZ56SCx1Athn`, 4,327 credits charged in all for pictures and clips (with the connector's 50% launch discount). All 1280×720.
The key art and the first lobby picture were the references.
| File | Made from | Credits |
|---|---|---|
| `public/ui/lobby-bg.webp` (second version, replaced 2026-12-24, see below) | `gpt-image-2.5-sunburst`, generation `lTZUpf1Agao280bonwQW` | 216 |
| `public/ui/loading/title-intro.webm` (3.6 s, 60 pictures a second, plays once) | two `veo-3.1-lite` clips: Aaron glides in `y9VLKVgcb6SzHvtMBvZE` and breaks the Time Stone `hchvEoIOtehSWHYfJVcM` | 364 + 364 |
| – their first, middle and last pictures (not shipped) | `gpt-image-2.5-sunburst`: `BupsWdz1KRNgRj7IMW7I`, `UIZPbICuzilCVB8P7gJt`, `70lae6H1NGLWeNgZhTTd` | 216 + 216 + 338 |
| `public/ui/loading/title-loop.webm` (8 s, loops) | no video model: `title-hero`, stones cut from the key art and a background without them (`gpt-image-2.5-sunburst`, `HC4r7B07Yvd9Y4jw1Cmp`), each floating on its own | 216 |
| not used: Time Stone picture and three earlier clips | `o12OiOYvqtTPGoWmUdnC`, `OkOL9StzgWleel90hlEX`, `VInpLKT1BIhowyQ8BL5w`, `NWArJrMONuWQEa791Qo7` | 216 + 3 × 727 |

`scripts/make-title.py` builds both clips (VP9, no sound). It speeds the generated clips up with motion blur and draws the speed streaks, the ball
of light, the glass shards and all the floating in code. Speed and timing were measured from the user's Free Fire video; none of its pictures are used.

Title sound `public/audio/title.mp3` (7 s): `eleven_text_to_sound_v3`, 12 takes, 96 credits; mixed by `scripts/make-title-sound.sh` from
fly0 `UrBfLLH0FGgAP2IBQCoY`, fly1 `adsBujc5Dn24XQiUzheO`, fly2 `nrQubqZ97oLnTqrZsfZd`, hit1 `MqEU86mBtZXmMgUmHCuz`, hit2 `reG2iqTCcEVg6umE4CTM`, music `XvAGxxzlbtvE4ojuX55o`.

## The Fold Gate lobby (2026-12-24, user request)
| File | Made from | Credits |
|---|---|---|
| `public/ui/lobby-bg.webp` (2200×1228) | Nano Banana Pro (`gemini-3-pro-image`), generation `7HBl8xCl1e92130aERvr`, flow `riQvjUi8N5WphktgNDyf` | 609 |

The user's screenshots of four other games were looked at for ideas about layout only. None of their art, names or logos is used.
Gate glow, lamps, mist, the hero's shadow and the reflection in the wet floor are made in code.
