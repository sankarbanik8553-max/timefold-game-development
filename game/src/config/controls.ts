/** Logical actions used by every input source (spec §17). */
export type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'interact' | 'ability' | 'timeShift' | 'characterSelect' | 'pause'
  /** Basic attack (only in levels with encounters). */
  | 'attack'
  /** Combat skill and guard; holding `attack` is the third skill (CombatSkills). */
  | 'skill' | 'guard';

export const KEYBOARD_BINDINGS: Record<Action, string[]> = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  jump: ['Space'],
  interact: ['KeyE'],
  ability: ['KeyQ'],
  timeShift: ['KeyT', 'ShiftLeft'],
  characterSelect: ['KeyC'],
  pause: ['Escape', 'KeyP'],
  attack: ['KeyF', 'KeyJ'],
  skill: ['KeyR', 'KeyK'],
  guard: ['KeyG', 'KeyL'],
};

/** Standard-mapping gamepad button indices. */
export const GAMEPAD_BINDINGS: Partial<Record<Action, number[]>> = {
  jump: [0],          // A / Cross
  interact: [2],      // X / Square
  ability: [3],       // Y / Triangle
  timeShift: [5, 7],  // RB / R2
  characterSelect: [4], // LB
  pause: [9],         // Start
  attack: [1],        // B / Circle
  skill: [12, 11],    // D-pad up / press the right stick
  guard: [6],         // LT / L2
};

export const GAMEPAD_DEADZONE = 0.25;
