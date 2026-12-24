# Ruby system — design

**Status: built (2026-12-24).** Found in the game, saved, and spent on the Characters page.

- Rubies are introduced in **Level 12 (Echo Caverns)** through a story event. Before that there is no
  wallet and no Ruby recruitment. The event is the first Ruby, on the road of Level 12
  (`ch5-answering-dark:ruby-first` in the save).
- Earned only in play: optional puzzles, hidden rooms, mystery encounters, secret treasures, optional
  challenges. So far: three in Level 12 (one of them on the road), two in Level 13. Each counts once, ever.
- Costs: Solaris 5, Vexa 3, Orion 3, Lyra 1. Darius and the original four are never sold.
- **No real money, no random rolls, no loot boxes.** A purchase is a direct, permanent exchange.

## Transaction rules (`CharacterUnlockSystem.ts`)
`recruitWithRubies(id, state)` returns a new state or a reason, and never mutates its input.
Refusals: `unknown` id, already `owned`, `notForSale` (story character), `walletInactive` (before
Level 12), `insufficient` (also for negative or fractional balances). So: no negative balance, no double
purchase, no double deduction, no invalid ids, no unlocking without enough Rubies.

## Saving and paying
The game's save (IndexedDB, this browser or app only, not synced across devices) holds `rubies` and `recruited`.
Unlock asks first, naming the price and what is left; `recruitInSave` then reads, checks and writes in one transaction.
Five Rubies are enough for Solaris, or for Vexa or Orion and Lyra with one to spare, but not for everyone: more come with later chapters.

## Still to do
Levels in which Solaris, Vexa, Orion and Lyra can be played. Until then they stand and speak in the lobby, and the question before paying says so.
