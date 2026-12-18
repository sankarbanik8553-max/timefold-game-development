# Ruby system — design

**Status: rules written and unit-tested; no wallet, no saving, no purchase button that works yet
(Milestone 6).**

- Rubies are introduced in **Level 12 (Echo Caverns)** through a story event. Before that there is no
  wallet and no Ruby recruitment. Until the game reports the event, *having completed Level 12* stands in
  for it (`walletActive`).
- Earned only in play: optional puzzles, hidden rooms, mystery encounters, secret treasures, optional
  challenges. Amounts per source are not decided yet.
- Costs: Solaris 5, Vexa 3, Orion 3, Lyra 1. Darius and the original four are never sold.
- **No real money, no random rolls, no loot boxes.** A purchase is a direct, permanent exchange.

## Transaction rules (`CharacterUnlockSystem.ts`)
`recruitWithRubies(id, state)` returns a new state or a reason, and never mutates its input.
Refusals: `unknown` id, already `owned`, `notForSale` (story character), `walletInactive` (before
Level 12), `insufficient` (also for negative or fractional balances). So: no negative balance, no double
purchase, no double deduction, no invalid ids, no unlocking without enough Rubies.

## Still to do (Milestone 6)
Saving the wallet and purchases (IndexedDB, this browser only — not synced across devices), a
confirmation step before spending, protection against a double click, and getting the real Level 12
event and Ruby amounts from the game.
