import { FIRST_ORDER, idOfLevel } from '../src/config/levels';
import { describe, expect, it } from 'vitest';
import { defaultSave, sanitizeSave, SAVE_VERSION } from '../src/save/SaveData';
import { MemoryStorage, SaveSystem, type SaveStorage } from '../src/save/SaveSystem';

describe('save data', () => {
  it('missing or garbage data falls back to safe defaults', () => {
    for (const bad of [undefined, null, 42, 'x', [], { completedLevels: 'nope', settings: 7 }]) {
      const s = sanitizeSave(bad);
      expect(s.version).toBe(SAVE_VERSION);
      expect(s.unlockedCharacters).toEqual(['aaron']);
      expect(s.settings.musicVolume).toBeGreaterThanOrEqual(0);
    }
  });

  it('filters invalid values and clamps settings', () => {
    const s = sanitizeSave({
      completedLevels: [1, 2, 2, 51, -1, 3.5, '4'],
      unlockedCharacters: ['kael', 'hacker', 'kael'],
      timeShards: -50,
      settings: { musicVolume: 9, sfxVolume: -1, graphics: 'ultra', cameraSensitivity: 0.1 },
      checkpoint: { level: 'x', id: 5 },
    });
    expect(s.completedLevels).toEqual([1, 2]);
    expect(s.unlockedCharacters).toEqual(['aaron', 'kael']); // Aaron always available
    expect(s.timeShards).toBe(0);
    expect(s.settings.musicVolume).toBe(1);
    expect(s.settings.sfxVolume).toBe(0);
    expect(s.settings.graphics).toBe('auto');
    expect(s.settings.cameraSensitivity).toBe(0.5);
    expect(s.checkpoint).toBeNull();
  });

  it('round-trips through storage', async () => {
    const storage = new MemoryStorage();
    const a = new SaveSystem(storage);
    await a.load();
    a.data.checkpoint = { level: 'proto-forest-gate', id: 'cp-chasm' };
    a.data.settings.musicVolume = 0.3;
    await a.save();
    const b = new SaveSystem(storage);
    await b.load();
    expect(b.data.checkpoint).toEqual({ level: 'proto-forest-gate', id: 'cp-chasm' });
    expect(b.data.settings.musicVolume).toBe(0.3);
    expect(b.hasProgress()).toBe(true);
  });

  it('a failing storage never crashes the game', async () => {
    const broken: SaveStorage = {
      read: async () => { throw new Error('disk on fire'); },
      write: async () => { throw new Error('disk on fire'); },
      remove: async () => {},
    };
    const s = new SaveSystem(broken);
    const origWarn = console.warn;
    console.warn = () => {};
    await expect(s.load()).resolves.toEqual(expect.objectContaining({ version: SAVE_VERSION }));
    await expect(s.save()).resolves.toBeUndefined();
    console.warn = origWarn;
  });

  it('reset keeps settings but clears progress', async () => {
    const s = new SaveSystem(new MemoryStorage());
    s.data.completedLevels = [1];
    s.data.settings.sfxVolume = 0.1;
    await s.resetProgress();
    expect(s.data.completedLevels).toEqual([]);
    expect(s.data.settings.sfxVolume).toBe(0.1);
    expect(defaultSave().settings.sfxVolume).not.toBe(0.1);
  });

  it('level mechanism state survives a round trip and rejects junk', () => {
    const ok = sanitizeSave({ levelState: { 'proto-forest-gate': { used: ['mural', 'mural', 7], solved: ['shrine-seal'] } } });
    expect(ok.levelState['proto-forest-gate']).toEqual({ used: ['mural'], solved: ['shrine-seal'] });
    for (const bad of [null, 'x', [1, 2], { lvl: 'nope' }, { lvl: { used: 'a', solved: {} } }]) {
      const s = sanitizeSave({ levelState: bad });
      for (const st of Object.values(s.levelState)) {
        expect(Array.isArray(st.used) && Array.isArray(st.solved)).toBe(true);
      }
    }
    expect(sanitizeSave({}).levelState).toEqual({});
  });
});

describe('character style default (save v2)', () => {
  it('defaults to sculpted', () => {
    expect(defaultSave().settings.characterStyle).toBe('sculpted');
  });
  it('moves v1 saves (old classic default) to sculpted once', () => {
    const s = sanitizeSave({ version: 1, settings: { characterStyle: 'classic' } });
    expect(s.settings.characterStyle).toBe('sculpted');
    expect(s.version).toBe(3);
  });
  it('keeps an explicit classic choice made on v2', () => {
    const s = sanitizeSave({ version: 2, settings: { characterStyle: 'classic' } });
    expect(s.settings.characterStyle).toBe('classic');
  });
});

describe('finished levels keep their place when levels are added (save v3)', () => {
  it('an old save loses nothing: every number becomes the same level', () => {
    const s = sanitizeSave({ version: 2, completedLevels: Array.from({ length: 21 }, (_, i) => i + 1) });
    expect(s.completed).toEqual(FIRST_ORDER);
    expect(s.completedLevels.map((n) => idOfLevel(n))).toEqual(FIRST_ORDER);
  });
  it('is written by id and read back the same; an unknown id waits for its level', async () => {
    const sys = new SaveSystem(new MemoryStorage());
    sys.data = sanitizeSave({ version: 3, completed: ['ch1-heartwood', 'from-a-later-version'], completedLevels: [1, 2, 3] });
    expect(sys.data.completedLevels).toEqual([4]); // the ids count, not the numbers
    sys.data.completedLevels.push(5);
    await sys.save();
    const back = await sys.load();
    expect(back.completedLevels).toEqual([4, 5]);
    expect(back.completed).toEqual(['ch1-heartwood', 'from-a-later-version', 'ch1-rootway']);
  });
});
