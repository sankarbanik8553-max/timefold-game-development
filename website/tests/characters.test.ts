import { stageNumber } from '../src/data/levelOrder';
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { CHARACTERS, characterById, neighbour } from '../src/characters/CharacterRegistry';
import {
  NEW_PLAYER, canRecruit, cardStatus, isOwned, matchesFilter, recruitWithRubies, walletActive, type PlayerCharacterState,
} from '../src/characters/CharacterUnlockSystem';
import { POWER_CUES } from '../src/characters/PowerFx';
import { parseHash, toHash } from '../src/utils/router';

const SPEC: Record<string, { title: string; tier: string; cost: number | null; skills: string[] }> = {
  solaris: { title: 'The Light Shaper', tier: 'ultra', cost: 5, skills: ['Radiant Burst', 'Light Dominion'] },
  vexa: { title: 'The Shadow Weaver', tier: 'powerful', cost: 3, skills: ['Shadow Step', 'Umbral Bind'] },
  orion: { title: 'The Storm Caller', tier: 'powerful', cost: 3, skills: ['Tempest Strike', 'Stormstride'] },
  lyra: { title: 'The Echo Seer', tier: 'moderate', cost: 1, skills: ['Echo Vision+', 'Memory Link'] },
  darius: { title: 'The Pathfinder', tier: 'basic', cost: null, skills: ['Terrain Scan', 'Field Support'] },
};
const at = (levelsCompleted: number, rubies = 0, purchased: string[] = []): PlayerCharacterState => ({ levelsCompleted, rubies, purchased });

describe('character registry', () => {
  it('holds the nine characters in order with unique ids', () => {
    expect(CHARACTERS.map((c) => c.name)).toEqual(['Aaron', 'Aerin', 'Kael', 'Nyra', 'Solaris', 'Vexa', 'Orion', 'Lyra', 'Darius']);
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(9);
  });
  it('keeps the original four on their story recruitment', () => {
    expect(characterById('aaron')!.recruitment).toEqual({ kind: 'start' });
    expect(characterById('aerin')!.recruitment).toMatchObject({ kind: 'story', level: stageNumber(3) });
    expect(characterById('kael')!.recruitment).toMatchObject({ kind: 'story', level: stageNumber(6) });
    expect(characterById('nyra')!.recruitment).toMatchObject({ kind: 'story', level: stageNumber(10) });
    expect(characterById('aaron')!.abilities.map((a) => a.name)).toEqual(['Time Shift', 'Echo Sight']);
  });
  it('matches the spec for the five new characters, with exactly their two skills', () => {
    for (const [id, s] of Object.entries(SPEC)) {
      const c = characterById(id)!;
      expect(c.title).toBe(s.title);
      expect(c.tier).toBe(s.tier);
      expect(c.abilities.map((a) => a.name)).toEqual(s.skills);
      if (s.cost === null) expect(c.recruitment).toEqual({ kind: 'story', level: stageNumber(15), provisional: true });
      else expect(c.recruitment).toEqual({ kind: 'ruby', cost: s.cost });
      expect(c.model.status).toBe('available');
    }
  });
  it('points every portrait and skill icon at a file that exists', () => {
    for (const c of CHARACTERS) {
      expect(existsSync(`public/${c.portrait}`), c.portrait).toBe(true);
      for (const a of c.abilities) expect(existsSync(`public/${a.icon}`), a.icon).toBe(true);
    }
  });
  it('wraps prev / next', () => {
    expect(neighbour('aaron', -1).id).toBe('darius');
    expect(neighbour('darius', 1).id).toBe('aaron');
  });
});

describe('recruitment rules', () => {
  it('a new player owns only Aaron and has no wallet', () => {
    expect(CHARACTERS.filter((c) => isOwned(c, NEW_PLAYER)).map((c) => c.id)).toEqual(['aaron']);
    expect(walletActive(NEW_PLAYER)).toBe(false);
    expect(canRecruit('lyra', at(stageNumber(12) - 1, 99))).toEqual({ ok: false, reason: 'walletInactive' });
  });
  it('story companions join by level and cannot be bought', () => {
    expect(isOwned(characterById('kael')!, at(stageNumber(6)))).toBe(true);
    expect(isOwned(characterById('darius')!, at(stageNumber(15) - 1))).toBe(false);
    expect(isOwned(characterById('darius')!, at(stageNumber(15)))).toBe(true);
    expect(canRecruit('nyra', at(stageNumber(5), 9))).toEqual({ ok: false, reason: 'notForSale' });
  });
  it('deducts once, never twice, never below zero', () => {
    const r = recruitWithRubies('vexa', at(stageNumber(12), 4));
    expect(r).toMatchObject({ ok: true, state: { rubies: 1, purchased: ['vexa'] } });
    if (!r.ok) throw new Error('expected ok');
    expect(recruitWithRubies('vexa', r.state)).toEqual({ ok: false, reason: 'owned' });
    expect(recruitWithRubies('orion', r.state)).toEqual({ ok: false, reason: 'insufficient' });
    expect(recruitWithRubies('solaris', at(stageNumber(12), 4))).toEqual({ ok: false, reason: 'insufficient' });
    expect(recruitWithRubies('ghost', at(stageNumber(12), 50))).toEqual({ ok: false, reason: 'unknown' });
    expect(recruitWithRubies('lyra', at(stageNumber(12), -3))).toEqual({ ok: false, reason: 'insufficient' });
    expect(recruitWithRubies('lyra', at(stageNumber(12), 0.5))).toEqual({ ok: false, reason: 'insufficient' });
  });
  it('does not mutate the input state', () => {
    const s = at(stageNumber(12), 5);
    recruitWithRubies('solaris', s);
    expect(s).toEqual(at(stageNumber(12), 5));
  });
  it('filters and labels cards', () => {
    const count = (f: Parameters<typeof matchesFilter>[1]) => CHARACTERS.filter((c) => matchesFilter(c, f, NEW_PLAYER)).length;
    expect([count('all'), count('owned'), count('locked'), count('ultra'), count('powerful'), count('moderate'), count('basic'), count('story')])
      .toEqual([9, 1, 8, 1, 2, 1, 1, 4]);
    expect(cardStatus(characterById('darius')!, NEW_PLAYER)).toBe(`Free · Lv ${stageNumber(15)}`);
    expect(cardStatus(characterById('solaris')!, NEW_PLAYER)).toBe('5');
    expect(cardStatus(characterById('aaron')!, NEW_PLAYER)).toBe('Owned');
  });
});

describe('characters route', () => {
  it('parses and round-trips', () => {
    expect(parseHash('#/characters')).toEqual({ page: 'characters' });
    expect(parseHash('#/characters/vexa')).toEqual({ page: 'characters', id: 'vexa' });
    expect(toHash(parseHash('#/characters/vexa'))).toBe('#/characters/vexa');
    expect(toHash({ page: 'characters' })).toBe('#/characters');
  });
});

import { DIALOGUE, audioSrc, dialogueFor, moveFor } from '../src/characters/CharacterDialogue';

describe('3D models and dialogue', () => {
  it('every character has an available GLB model file', () => {
    for (const c of CHARACTERS) {
      expect(c.model.status, c.id).toBe('available');
      expect(existsSync(`public/${c.model.path}`), c.model.path).toBe(true);
    }
  });

  it('all nine characters are voiced: who they are, their power, their story', () => {
    expect(Object.keys(DIALOGUE)).toEqual(CHARACTERS.map((c) => c.id));
    for (const c of CHARACTERS) {
      const lines = dialogueFor(c.id);
      expect(lines[0].key, c.id).toBe('intro');
      expect(lines[0].text, c.id).toContain(c.name);
      expect(new Set(lines.map((l) => l.key)).size).toBe(lines.length);
      for (const k of ['ability_1', 'story', 'idle', 'select']) expect(lines.some((l) => l.key === k), `${c.id} ${k}`).toBe(true);
      expect(lines.filter((l) => l.key.startsWith('ability')).length, c.id).toBe(c.abilities.length);
      for (const l of lines) expect(existsSync(`public/${audioSrc(c.id, l.key)}`), audioSrc(c.id, l.key)).toBe(true);
      expect(c.voice.status).toBe('generated');
    }
  });

  it('every line is short', () => {
    for (const [id, lines] of Object.entries(DIALOGUE)) for (const l of lines) expect(l.text.split(' ').length, `${id}: ${l.text}`).toBeLessThanOrEqual(9);
  });

  it('ability lines name the character\'s own two skills (no invented abilities)', () => {
    for (const [id, spec] of Object.entries(SPEC)) {
      const [a1, a2] = ['ability_1', 'ability_2'].map((k) => dialogueFor(id).find((l) => l.key === k)!.text);
      expect(a1.startsWith(spec.skills[0].replace('+', '')), `${id}: ${a1}`).toBe(true);
      expect(a2.startsWith(spec.skills[1]), `${id}: ${a2}`).toBe(true);
    }
  });

  it('a hero shows their power when naming themselves or a skill', () => {
    expect([moveFor('intro'), moveFor('ability_1'), moveFor('ability_2'), moveFor('story')]).toEqual(['power', 'power', 'power', 'talk']);
  });

  it('every hero has their own power effects, inside the time their move lasts', () => {
    for (const c of CHARACTERS) {
      const cues = POWER_CUES[c.id];
      expect(cues.length, c.id).toBeGreaterThan(4);
      for (const q of cues) {
        expect(q.t[0]).toBeLessThan(q.t[1]);
        expect(q.t[1], `${c.id} ${q.kind}`).toBeLessThanOrEqual(3.9);
      }
    }
    expect(['shade', 'smoke'].every((k) => POWER_CUES.vexa.some((q) => q.kind === k))).toBe(true);
  });
});
