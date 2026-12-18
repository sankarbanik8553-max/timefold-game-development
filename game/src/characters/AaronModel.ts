import { CharacterModel } from './CharacterModel';

export type { CharacterAnimState } from './CharacterModel';

/** Aaron's model (kept for compatibility; all characters share `CharacterModel`). */
export class AaronModel extends CharacterModel {
  constructor() {
    super('aaron');
  }
}
