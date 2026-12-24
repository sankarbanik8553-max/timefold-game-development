# Chapter 1 rebuilt as open land

Approved direction: Levels 1–13 rebuilt chapter by chapter with free movement, free camera and the fold.
Story, puzzles, collectibles and their ids stay, so saves stay valid. The side-view levels are kept in the code.
A rebuilt level replaces the old one in the campaign only when it can be played from start to end and is tested.

## What each level teaches
| Level | Kept from the old level | New |
|---|---|---|
| 1 The Waking Grove | Core at the altar, Time Shift, rockfall, fallen tree, root steps, cellar, walkway | Free forest; at the end the Core shows its second gift, **the Fold** |
| 2 The Forest Gate | Echo Sight, mural, glyph stones in the order Star, Sun, Moon | The three stones stand apart in one valley, any road between them |
| 3 The Thornwood | Aerin, key-stone, brambles, sinkhole, first fights | Fights on open ground |
| 4 The Heartwood | Sun, Moon and Star roots, the rift | Three roots reached in any order, woken in the right one |

## Level 1: the land (metres; start in the south, north is −z)
| Place | Where | What happens |
|---|---|---|
| Clearing | (0, 62) | Walk, look, jump. A cyan pulse shows through the trees |
| Altar | (0, 30) | Take the Time Core. Before that there is no Time Shift and no Fold |
| Ridge with a passage | z = 13 | Present: a rockfall fills the passage. Past: open |
| Gorge, 13 m wide | z = 2 … −11 | Past: open, too wide to jump. Present: the great tree lies across it at x = −14 |
| Oak yard | z = −11 … −32 | Present: the roots have lifted stones into steps up the cliff (6 m) at x = 12 |
| Root Cellar | (−26, −25) | Hidden. Its door is buried in the Present, open in the Past. Seed Jar inside |
| Fold stone | (0, −41) | On the cliff. Touch it: the Core learns to fold |
| Ravine, 13 m wide | z = −47 … −60 | Two ways over: Time Shift (the walkway is whole in the Past) or fold the far side here |
| Overlook | (0, −70) | Goal |

No enemies, as before: the first fight is in Level 3.

## Decisions made here (small, can be changed)
- The fold is learned at the end of Level 1. Earlier it would let players skip the Time Shift lessons; later it would hide the idea that stands out.
- Shifting time is refused where a stone would appear around the hero, as in the old levels.

## Level 2: the land (metres; start in the south)
| Place | Where | What happens |
|---|---|---|
| Forest road | (0, 64) | Start |
| Chasm, 13 m wide | z = 45 … 32 | Past: the bridge is whole. Or fold the far side here |
| Gate clearing | (0, 27) | Sun Disc in the west (Past only), Gate Keeper's log in the east |
| Chronari gate | (0, 4) | Past: sealed. Present: crumbled, open |
| Cliff, 5 m | z = −16 | Stairs at x = 12, only in the Past |
| Mural | (0, −26) | Touch it: the Core learns Echo Sight |
| Star, sun and moon stones | (23, −37), (−21, −41), (2, −44) | Order star, sun, moon, shown by Echo Sight. Long ago living roots close round the star stone; the moon stone answers only in the Past |
| Watcher's Ledge | (−18.6, −27.4) | Secret: steps that are firm only while Echo Sight is open |
| Shrine door and Time Shrine | (0, −56), (0, −70) | The door sinks when all three are lit. Goal |

## Level 3: the land (metres; start in the south)
| Place | Where | What happens |
|---|---|---|
| Thorn path | (0, 66) | Start |
| Key-stone, grove gate | (7, 54), (0, 46) | The stone answers only in the Past; thorns fill the gateway in the Present |
| Aerin's grove | (0, 27) | Aerin joins |
| Bramble gap, 12 m wide | z = 14 … 2 | Aerin's root bridge, or four steps that Echo Sight makes firm (x = −7), or the fold |
| Root-bound door | (0, −12) | Aerin moves the roots, or old stairs at x = 13 over the wall (Past; a Time Shard on top) |
| Root yard | (0, −29) | First fight: two Shadowlings, then three |
| Nest | (28, −30) | Secret: Aerin grows leaf steps. Seed Lantern and survey log |
| Sinkhole, 12 m wide | z = −45 … −57 | The fallen tree at x = −9 (Present), or the fold |
| Edge of the wood | (0, −70) | Goal, once the yard is safe |

Decision made here (small, can be changed): Aerin walks with Aaron and wakes the seeds herself when asked, instead of the player switching to her.

## Level 4: the land
| Place | Where | What happens |
|---|---|---|
| Last glade | (0, 66) | Start, Aerin walks along |
| Sun rock | (−25, 38), roof 4.4 m | Sun root on the roof: old stairs (Past) or Aerin's vines. Hidden hollow inside, open only in the Past |
| Moon pit | (25, 38) | Island in a pit: fallen log (Present), Aerin's root bridge, or the fold. The stone answers only in the Past |
| Star wall | z = 17 | Root-bound door (Aerin), or three steps Echo Sight makes firm at x = −11 |
| Heartwood door | z = −2 | Opens when Sun, Moon, Star are woken in that order; a wrong one puts them all out |
| The Heartwood | (0, −14.5) | The vision |
| Fracture Rift, 22 m wide | z = −25 … −47 | Stones whole in the Past; a ward bars the middle (go to the Present); crystal bars the far side (go to the Past). The fold does not work here |
| Forest's edge | (0, −71) | Two Thorn Crawlers, then the end of the chapter |

## State
| Level | Rules (unit tests) | Picture | Browser test | In the campaign |
|---|---|---|---|---|
| 1 | `tests/openWakingGrove.test.ts` | checked, `?level=1&open` | `npm run smoke:open1` passes | no |
| 2 | `tests/openForestGate.test.ts` | checked, `?level=2&open` | `npm run smoke:opench1` passes | no |
| 3 | `tests/openThornwood.test.ts` | checked, `?level=3&open` | passes | no |
| 4 | `tests/openHeartwood.test.ts` | checked, `?level=4&open` | passes | no |

Still open: joining these to the campaign (old saves, stars, missions, Past Self), a real-phone test, and a person judging the difficulty.
