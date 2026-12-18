/** World progression — 8 chapters, 20 levels (spec §11). Do not alter. */
export interface ChapterDef {
  id: number;
  name: string;
  levels: number[];
  palette: { sky: number; fog: number; key: number; accent: number };
  goals: string[];
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 1, name: 'Ancient Forest', levels: [1, 2, 3, 4],
    palette: { sky: 0x9fd4c8, fog: 0x7fb39a, key: 0xffe2a8, accent: 0x3fa34d },
    goals: ['Discover the Time Core', 'Learn Time Shift', 'Learn Echo Sight', 'Recruit Aerin (L3)'],
  },
  {
    id: 2, name: 'Sunken Ruins', levels: [5, 6],
    palette: { sky: 0x2a5d8a, fog: 0x1d4466, key: 0x9fd0ff, accent: 0x38c6e8 },
    goals: ['Explore submerged ruins', 'Temporal chambers', 'Recruit Kael (L6)'],
  },
  {
    id: 3, name: 'Crystal Canyons', levels: [7, 8],
    palette: { sky: 0x3a1f5c, fog: 0x2b1747, key: 0xd9b8ff, accent: 0xb04fe8 },
    goals: ['Energy-based puzzles', 'Chronari experiments', 'Hidden routes & secrets'],
  },
  {
    id: 4, name: 'Abandoned City', levels: [9, 10, 11],
    palette: { sky: 0x8a8070, fog: 0x6b6255, key: 0xffd59a, accent: 0xe08a1e },
    goals: ['Ancient machinery', 'Activate generators', 'Recruit Nyra (L10)'],
  },
  {
    id: 5, name: 'Echo Caverns', levels: [12, 13],
    palette: { sky: 0x101a3a, fog: 0x0c1430, key: 0x7fb0ff, accent: 0x4f7fff },
    goals: ['Echo Sight challenges', 'Memory fragments', 'More about the Fracture'],
  },
  {
    id: 6, name: 'Temporal Peaks', levels: [14, 15],
    palette: { sky: 0x7fa8d8, fog: 0x9cb8dc, key: 0xffffff, accent: 0x9fe8ff },
    goals: ['Unstable time zones', 'Complex platforming', 'Combined abilities'],
  },
  {
    id: 7, name: 'Time Lab', levels: [16, 17, 18],
    palette: { sky: 0x0b2236, fog: 0x0a1a2a, key: 0x8fe8ff, accent: 0x22d3ee },
    goals: ['Chronari research', 'The true history', 'The Keeper revealed'],
  },
  {
    id: 8, name: 'Final Timeline', levels: [19, 20],
    palette: { sky: 0x3a0f2a, fog: 0x2a0a20, key: 0xff9fb8, accent: 0xff3f6f },
    goals: ['Confront the Keeper', 'Restore the flow of time', 'Sequel mystery'],
  },
];

export const TOTAL_LEVELS = 20;

export function chapterForLevel(level: number): ChapterDef | undefined {
  return CHAPTERS.find((c) => c.levels.includes(level));
}
