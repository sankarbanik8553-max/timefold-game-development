import { describe, expect, it } from 'vitest';
import { AMBIENCE_FILE, BATTLE_FILE, MUSIC_FILE, SFX_NAMES, sfxFile } from '../src/audio/AudioSystem';

// Vite's glob import (no Node typings needed). `?raw` gives the file contents as
// a string; for a binary MP3 that is only used for the header and a size check.
const files = import.meta.glob('../public/audio/**/*.mp3', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const get = (p: string) => files[`../public/${p}`];

describe('audio assets', () => {
  it('lists each sound effect once', () => {
    expect(new Set(SFX_NAMES).size).toBe(SFX_NAMES.length);
    expect(SFX_NAMES.length).toBe(22);
  });

  it.each(SFX_NAMES.map((n) => [n]))('ships an MP3 for sfx "%s"', (name) => {
    const body = get(sfxFile(name));
    expect(body, sfxFile(name)).toBeDefined();
    expect(body.startsWith('ID3')).toBe(true);
    expect(body.length).toBeGreaterThan(1000);
  });

  it('ships the music and ambience loops', () => {
    for (const f of [MUSIC_FILE, BATTLE_FILE, AMBIENCE_FILE]) {
      const body = get(f);
      expect(body, f).toBeDefined();
      expect(body.startsWith('ID3')).toBe(true);
      expect(body.length).toBeGreaterThan(100_000);
    }
  });

  it('ships no stray audio files the game never loads', () => {
    const expected = new Set([...SFX_NAMES.map(sfxFile), MUSIC_FILE, BATTLE_FILE, AMBIENCE_FILE].map((p) => `../public/${p}`));
    expect(Object.keys(files).filter((k) => !expected.has(k))).toEqual([]);
  });
});
