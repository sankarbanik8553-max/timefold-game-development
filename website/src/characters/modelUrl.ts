import type { CharacterRecord } from './CharacterData';

/**
 * Where a character's GLB is loaded from. Normally its path under public/. A hosting build can map ids to
 * other URLs with VITE_MODEL_URLS='{"solaris":"https://…"}' (used for the Claude artifact, which stores
 * 3D models as uploaded assets rather than site files).
 */
const OVERRIDES: Record<string, string> = (() => {
  try { return JSON.parse((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_MODEL_URLS ?? '{}'); }
  catch { return {}; }
})();

export const modelUrl = (c: CharacterRecord): string => OVERRIDES[c.id] ?? c.model.path;
