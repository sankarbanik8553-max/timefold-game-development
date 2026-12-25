# Reward plan (template)

Works for any game: copy it, change the name, fill in the blanks marked `____`. The same blanks are in
`src/progression/rewards.ts` (`TO_SET`). **A reward with a blank is switched off and never shown.**

## 1. Currency

| Blank | Value |
|---|---|
| Game | TIMEFOLD |
| Currency name | `____` |
| Icon | `____` |
| What it can be spent on | `____` (suggestion: looks only, such as scarf colours, sword trails, lobby scenes) |

## 2. Categories

| Category | Why people enjoy it | Unlock condition | Value |
|---|---|---|---|
| **Milestone** | Progress you can see. The nearer the goal, the stronger the wish to reach it. | `____` levels finished (small) | `____` |
| | | `____` levels finished (large) | `____` |
| | | `____` chapters finished | `____` |
| **Daily gift** | A friendly hello and a small reason to look in. | day of play 1 to 7 | `____` for each day |
| **Random drop** | Surprise. A gift nobody expected feels bigger than one that was earned. | fight won: chance `____` %, certain after `____` tries | `____` |
| | | hidden place found: chance `____` %, certain after `____` tries | `____` |
| **Mastery** | Pride in getting better. | `____` stars | `____` |
| | | `____` fights cleared | `____` |
| **Discovery** | Curiosity. "I found it myself." | `____` hidden places | `____` |
| **Collection** | An almost full set asks to be finished. | `____` collectibles | `____` |
| **Welcome back** | Being missed, not punished. | `____` days away | `____` |

## 3. What brings people back

1. **A goal within reach**: always show the next reward and how near it is.
2. **An open question**: each level ends on a mystery the next one answers.
3. **A rival who is you**: your own ghost and your best time.
4. **A good place to stop**: a player who stops satisfied comes back gladly.

## 4. Fair rules (built into the code)

- Rewards are earned by playing. They are never bought, and no drop can be paid for.
- The chance of a drop is shown to the player, and after a set number of tries it is certain.
- A missed day takes nothing away: the next gift simply waits. No countdowns, no lost streaks.
- One gift a day. Turning the clock back gives nothing twice.
- No level needs a reward to be finished.

## 5. Status

Done: categories, rules, blanks, tests (`tests/rewards.test.ts`). `openPoints()` lists every blank that is left.
Not done: values, saving, the pages in the lobby, the gift moment on screen. They follow once the blanks are filled in.
