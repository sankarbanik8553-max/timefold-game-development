import type { GraphicsSetting } from '../game/gameSave';
import type { Quality } from '../../lobby/LobbyStage';

/** The lobby's and the map's graphics follow the game's own Graphics setting; Auto picks Medium on phones and Low on weak devices. */
export function stageQuality(g: GraphicsSetting): Quality {
  if (g !== 'auto') return g;
  const nav = navigator as Navigator & { deviceMemory?: number };
  if ((nav.deviceMemory ?? 8) < 4 || (navigator.hardwareConcurrency ?? 8) < 4) return 'low';
  return matchMedia('(pointer: coarse)').matches || innerWidth < 900 ? 'medium' : 'high';
}
