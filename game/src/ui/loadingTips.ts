import { stageNumber } from '../config/levels';

/**
 * Gameplay tips on the loading screen. Each names the real control for the
 * device (keyboard or touch). Nothing here may promise a feature the game does
 * not have.
 */
export interface LoadingTip {
  keyboard: string;
  touch: string;
}

export const LOADING_TIPS: readonly LoadingTip[] = [
  {
    keyboard: 'Use Time Shift (T) to switch between the Past and the Present — a path that has crumbled today may still stand in the past.',
    touch: 'Tap the Time Shift button to switch between the Past and the Present — a path that has crumbled today may still stand in the past.',
  },
  {
    keyboard: 'Use Echo Sight (Q) to reveal hidden clues and the traces that time has left behind.',
    touch: 'Tap the Echo Sight button to reveal hidden clues and the traces that time has left behind.',
  },
  {
    keyboard: 'Explore carefully: quiet corners and cracked walls can hide secret rooms.',
    touch: 'Explore carefully: quiet corners and cracked walls can hide secret rooms.',
  },
  {
    keyboard: `From Level ${stageNumber(12)}, Rubies wait off the main road. Spend them on new characters in the lobby.`,
    touch: `From Level ${stageNumber(12)}, Rubies wait off the main road. Spend them on new characters in the lobby.`,
  },
  {
    keyboard: 'Each companion has their own ability (Q) — switch characters to overcome the challenge in front of you.',
    touch: 'Each companion has their own ability button — switch characters to overcome the challenge in front of you.',
  },
];
