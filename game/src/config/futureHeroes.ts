/**
 * The heroes of the lobby's Characters page that cannot be played in the levels yet
 * (website/src/characters/CharacterRegistry.ts; a test compares the two).
 */
export interface FutureHero {
  id: string; name: string; title: string; color: string;
  abilities: readonly string[];
  /** Rubies to recruit them in the lobby; null: they join through the story. */
  rubies: number | null;
}
export const FUTURE_HEROES: readonly FutureHero[] = [
  { id: 'solaris', name: 'Solaris', title: 'The Light Shaper', color: '#ffd15c', abilities: ['Radiant Burst', 'Light Dominion'], rubies: 5 },
  { id: 'vexa', name: 'Vexa', title: 'The Shadow Weaver', color: '#c56bff', abilities: ['Shadow Step', 'Umbral Bind'], rubies: 3 },
  { id: 'orion', name: 'Orion', title: 'The Storm Caller', color: '#4fa8ff', abilities: ['Tempest Strike', 'Stormstride'], rubies: 3 },
  { id: 'lyra', name: 'Lyra', title: 'The Echo Seer', color: '#6fe7ff', abilities: ['Echo Vision+', 'Memory Link'], rubies: 1 },
  { id: 'darius', name: 'Darius', title: 'The Pathfinder', color: '#5fe39a', abilities: ['Terrain Scan', 'Field Support'], rubies: null },
];

/** What the panel says when one of them is chosen. */
export function futureHeroText(h: FutureHero, recruited: boolean): string {
  const how = recruited ? 'Already yours.' : h.rubies === null ? 'Joins through the story, for free.' : `Recruit in the lobby for ${h.rubies} ${h.rubies === 1 ? 'Ruby' : 'Rubies'}.`;
  return `${h.name}: ${h.abilities.join(' and ')}. ${how} Not playable in the levels yet.`;
}
