/** Character data model. Every character on the site is a record of this shape (no roster is hard-coded in the UI). */

/** Recruitment tier. `story` = the four original companions, who join through the campaign. */
export type Tier = 'ultra' | 'powerful' | 'moderate' | 'basic' | 'story';

export const TIER_LABEL: Record<Tier, string> = {
  ultra: 'Ultra Powerful',
  powerful: 'Powerful',
  moderate: 'Moderate',
  basic: 'Basic',
  story: 'Story Companion',
};

export type Recruitment =
  | { kind: 'start' }
  /** Joins by finishing a level. `provisional` = proposed, not final in the story design. */
  | { kind: 'story'; level: number; provisional?: boolean }
  /** Recruited with Rubies once the Ruby wallet is active (Level 12). */
  | { kind: 'ruby'; cost: number };

export interface Ability {
  id: string;
  name: string;
  description: string;
  /** Icon image (ElevenLabs art), path relative to the page. */
  icon: string;
}

export type AssetStatus = 'available' | 'notGenerated';

export interface CharacterRecord {
  id: string;
  name: string;
  title: string;
  tier: Tier;
  recruitment: Recruitment;
  /** Main colour, used for glows and accents. */
  accent: string;
  element: string;
  role: string;
  /** Overview tab. */
  overview: string;
  /** Story tab: biography paragraphs. */
  biography: string[];
  /** Story tab: how they join. */
  recruitmentStory: string;
  abilities: Ability[];
  portrait: string;
  model: { path: string; status: AssetStatus; note: string };
  voice: { direction: string; status: 'notWritten' | 'scripted' | 'generated' };
  /** 'inGame' = playable in the game build; 'designed' = defined here, not in the game yet. */
  devStatus: 'inGame' | 'designed';
}

/** Dialogue categories each character will get (scripts: Milestone 4, audio: Milestone 5). */
export const VOICE_CATEGORIES = [
  'First introduction', 'Character selection', 'Character confirmation', 'Character rejection',
  'Level start', 'Puzzle discovery', 'Puzzle completion', 'Hidden treasure discovery', 'Ruby discovery',
  'Ability activation', 'Character switching', 'Story events', 'Idle remarks', 'Level completion',
] as const;

export type VoiceCategory = (typeof VOICE_CATEGORIES)[number];

/** Rubies: introduced in Level 12 (Echo Caverns). */
export const RUBY_INTRO_LEVEL = 12;
