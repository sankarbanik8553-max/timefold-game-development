import type { LevelDef } from '../levels/LevelData';
import { THEMES } from '../environments/themes';
import { sceneryFiles } from '../environments/scenery';
import { AMBIENCE_FILE, MUSIC_FILE, SFX_NAMES, sfxFile } from '../audio/AudioSystem';
import type { CharacterId } from '../config/characters';

/**
 * What the loading screen downloads before a level opens — only the next
 * scene's files: the level's painted backdrop pair and scanned scenery, the starting character's
 * sculpted model (when that style is in use) and the sound files. Companions'
 * models still load later, when they are first shown.
 */
export type AssetGroup = 'environment' | 'character' | 'audio';

export interface BootAsset {
  /** Key the owning system takes the bytes under (see core/preload.ts). */
  key: string;
  /** Path under the public folder (also the key into the size table). */
  path: string;
  group: AssetGroup;
  /** Expected size in bytes (from the build-time table; 0 if unknown). */
  size: number;
}

export function bootAssets(
  level: LevelDef,
  style: 'classic' | 'sculpted',
  sizes: Record<string, number>,
  character: CharacterId = 'aaron',
  /** Fetch the fine pictures and shapes (see scenery.ts). */
  fine = false,
): BootAsset[] {
  const theme = THEMES[level.environment] ?? THEMES.ancientForest;
  const out: BootAsset[] = [];
  const add = (key: string, path: string, group: AssetGroup) => out.push({ key, path, group, size: sizes[path] ?? 0 });
  const far = (fine && theme.fineBackdrop) || theme.backdrop;
  for (const file of [far.present, far.past]) add(`env:${file}`, `environments/${file}`, 'environment');
  for (const file of sceneryFiles(theme.scenes, fine)) add(`scenery:${file}`, file, 'environment');
  if (style === 'sculpted') add(`model:${character}`, `models/characters/${character}.glb`, 'character');
  for (const name of SFX_NAMES) add(`audio:${sfxFile(name)}`, sfxFile(name), 'audio');
  add(`audio:${MUSIC_FILE}`, MUSIC_FILE, 'audio');
  add(`audio:${AMBIENCE_FILE}`, AMBIENCE_FILE, 'audio');
  return out;
}

/** Weight of one setup step, in the same unit as file bytes (≈ the cost of a mid-size file). */
export const STEP_WEIGHT = 150_000;
/** Turning the downloaded backdrops and model into GPU-ready data. */
export const PREPARE_WEIGHT = 120_000;
/** Fallback weight for a file whose size is unknown. */
export const UNKNOWN_FILE_WEIGHT = 100_000;
