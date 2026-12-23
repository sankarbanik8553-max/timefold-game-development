/** The game's badges (game/src/progression/achievements.ts); tests/profile.test.ts checks the two lists match. */
export const BADGES: readonly { id: string; name: string; text: string }[] = [
  { id: 'time-core', name: 'Time Core Bearer', text: 'Found the Time Core in the Waking Grove.' },
  { id: 'echo-sight', name: 'Echo Seer', text: 'Awakened Echo Sight at the Chronari mural.' },
  { id: 'aerin', name: 'Friend of the Forest', text: 'Aerin joined the journey.' },
  { id: 'chapter-1', name: 'The Forest Remembers', text: 'Restored the Heartwood and completed Chapter 1.' },
  { id: 'ch1-secrets', name: 'Pathfinder', text: 'Discovered every hidden room in the Ancient Forest.' },
  { id: 'ch1-collector', name: 'Chronari Archivist', text: 'Found every relic, memory, log and Time Shard in the Ancient Forest.' },
];
