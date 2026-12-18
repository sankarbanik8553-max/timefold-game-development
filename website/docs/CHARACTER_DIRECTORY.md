> **Superseded** by the Characters section — see `CHARACTER_SELECTION_DESIGN.md` and `CHARACTER_BIBLE.md`.
> Kept for history.

# Character directory — plan (Milestone 3, not built yet)

The **Characters** page currently shows an honest "Coming soon — Milestone 3" notice.

## Data model (planned)
```ts
interface Character {
  id: string;
  name: string;
  role: string;              // "Not defined yet" allowed
  description: string;
  abilities: string[];       // may be empty → shown as "Not defined yet"
  recruitedIn?: number;      // level number, or undefined = available from the start
  portrait?: Blob;           // uploaded by the user, stored in IndexedDB
  builtIn: boolean;          // the four story characters
  createdAt: number; updatedAt: number;
}
```

## Starting characters
| Name | Role | Abilities | Joins |
|---|---|---|---|
| Aaron | Time Explorer | Time Shift, Echo Sight | From the start |
| Aerin | Nature Keeper | Nature Manipulation | Level 3 |
| Kael | Time Walker | Temporal Control | Level 6 |
| Nyra | Engineer | Technology and Energy Manipulation | Level 10 |

The four are not a limit: the directory will let you add and edit characters.

## Rules
- New characters get no abilities automatically; empty fields show "Not defined yet".
- Deleting a character always asks for confirmation (built-ins can be hidden, not deleted).
- Data lives in this browser's IndexedDB only; it does not sync between devices.
  Export/import (JSON) arrives in Milestone 4.
