import type { Region } from './types';

/** Size of the world-map art (public/map/world-map.jpg, ElevenLabs), in pixels. All map coordinates use this space. */
export const MAP_WIDTH = 1280;
export const MAP_HEIGHT = 720;
export const TOTAL_LEVELS = 50;

/**
 * The eight regions and their fixed level allocation (design brief v4.0, §3).
 * Do not change the ranges without the creator's approval.
 *
 * `status` is the creator's development status. Sunken Ruins and Crystal
 * Canyons are marked developed because Levels 5–8 are built and playable in the game (game/).
 */
export const REGIONS: readonly Region[] = [
  {
    id: 'ancient-forest', number: 1, name: 'Ancient Forest', firstLevel: 1, lastLevel: 4, status: 'developed',
    identity: ['Dense vegetation', 'Ancient stone ruins', 'Giant trees', 'Overgrown structures', 'Glowing temporal pathways', 'Atmospheric sunlight'],
    summary: 'A forest where time feels alive. Find the Time Core, learn to bend time and uncover the first traces of the Chronari.',
    accent: '#7ee07a',
    place: { x: 150, y: 612 }, label: { x: 60, y: 575, w: 210, h: 52 }, focus: { x: 0, y: 380, w: 600, h: 300 }, image: 'regions/ancient-forest.jpg',
  },
  {
    id: 'sunken-ruins', number: 2, name: 'Sunken Ruins', firstLevel: 5, lastLevel: 6, status: 'developed',
    identity: ['Submerged temples', 'Ancient underwater structures', 'Blue atmospheric lighting', 'Water reflections'],
    summary: 'A drowned Chronari city where the water rises and falls with time.',
    accent: '#5fd0e6',
    place: { x: 680, y: 664 }, label: { x: 640, y: 610, w: 210, h: 52 }, focus: { x: 560, y: 400, w: 560, h: 300 }, image: 'regions/sunken-ruins.jpg',
  },
  {
    id: 'crystal-canyons', number: 3, name: 'Crystal Canyons', firstLevel: 7, lastLevel: 8, status: 'developed',
    identity: ['Glowing crystals', 'Floating platforms', 'Purple and cyan energy', 'Suspended rock formations'],
    summary: 'Canyons of living crystal and floating stone.',
    accent: '#c58cff',
    place: { x: 1132, y: 602 }, label: { x: 1032, y: 548, w: 236, h: 52 }, focus: { x: 900, y: 260, w: 380, h: 400 }, image: 'regions/crystal-canyons.jpg',
  },
  {
    id: 'abandoned-city', number: 4, name: 'Abandoned City', firstLevel: 9, lastLevel: 11, status: 'developed',
    identity: ['Ancient city structures', 'Broken generators', 'Damaged machinery', 'Overgrown streets'],
    summary: 'A silent Chronari city of broken machines and overgrown streets.',
    accent: '#ffb35c',
    place: { x: 880, y: 392 }, label: { x: 1030, y: 228, w: 236, h: 52 }, focus: { x: 760, y: 160, w: 520, h: 280 }, image: 'regions/abandoned-city.jpg',
  },
  {
    id: 'echo-caverns', number: 5, name: 'Echo Caverns', firstLevel: 12, lastLevel: 19, status: 'developed',
    identity: ['Deep caves', 'Glowing formations', 'Memory projections', 'Hidden inscriptions'],
    summary: 'Deep caves where memories of the past still echo.',
    accent: '#a77bff',
    place: { x: 585, y: 424 }, label: { x: 470, y: 402, w: 210, h: 52 }, focus: { x: 380, y: 210, w: 450, h: 280 }, image: 'regions/echo-caverns.jpg',
  },
  {
    id: 'temporal-peaks', number: 6, name: 'Temporal Peaks', firstLevel: 20, lastLevel: 27, status: 'planned',
    identity: ['Floating ruins', 'Unstable platforms', 'Temporal storms', 'Large mountain structures'],
    summary: 'Storm-torn mountains where the ground itself drifts through time.',
    accent: '#9fd4ff',
    place: { x: 110, y: 352 }, label: { x: 30, y: 322, w: 214, h: 52 }, focus: { x: 0, y: 120, w: 460, h: 280 }, image: 'regions/temporal-peaks.jpg',
  },
  {
    id: 'time-lab', number: 7, name: 'Time Lab', firstLevel: 28, lastLevel: 38, status: 'planned',
    identity: ['Chronari research facilities', 'Advanced machinery', 'Energy chambers', 'Research archives'],
    summary: 'The Chronari research halls where the Chrono Engine was studied.',
    accent: '#46e3ff',
    place: { x: 1010, y: 176 }, label: { x: 990, y: 160, w: 200, h: 52 }, focus: { x: 760, y: 20, w: 520, h: 220 }, image: 'regions/time-lab.jpg',
  },
  {
    id: 'final-timeline', number: 8, name: 'Final Timeline', firstLevel: 39, lastLevel: 50, status: 'planned',
    identity: ['Distorted realities', 'Fractured landscapes', 'Chrono Engine', 'Final temporal chamber'],
    summary: 'Where every timeline fractures, at the heart of the Chrono Engine.',
    accent: '#e070ff',
    place: { x: 440, y: 150 }, label: { x: 20, y: 128, w: 210, h: 52 }, focus: { x: 120, y: 0, w: 420, h: 230 }, image: 'regions/final-timeline.jpg',
  },
];

export const regionById = (id: string): Region | undefined => REGIONS.find((r) => r.id === id);
export const regionByNumber = (n: number): Region | undefined => REGIONS.find((r) => r.number === n);
export const regionOfLevel = (level: number): Region | undefined =>
  REGIONS.find((r) => level >= r.firstLevel && level <= r.lastLevel);

export const STATUS_LABEL: Record<Region['status'], string> = {
  developed: 'Developed',
  comingSoon: 'Coming soon',
  planned: 'Planned',
};
