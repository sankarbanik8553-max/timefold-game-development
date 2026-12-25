import { takePreloaded } from '../core/preload';
/**
 * Audio system.
 *
 * Sound effects, the forest ambience and the exploration music are recorded
 * files generated with ElevenLabs (see docs/ASSET_MANIFEST.md for generation
 * ids). They are fetched and decoded after the first user gesture. Until a file
 * has decoded — or if it fails to load — the original WebAudio synth version of
 * the same sound plays instead, so the game is never silent and never blocks on
 * audio.
 *
 * The music and ambience ("the bed") loop with overlapping crossfades, so MP3
 * encoder padding never produces an audible gap. The Past era runs the bed
 * through a warm filter (low-pass + low-shelf lift).
 */
export type Sfx =
  | 'jump' | 'land' | 'shiftPast' | 'shiftPresent' | 'deny' | 'checkpoint' | 'solve' | 'ui'
  | 'echoOn' | 'echoOff' | 'awaken' | 'stone' | 'wrong' | 'door' | 'collect' | 'dormant'
  | 'switch' | 'recruit' | 'grow' | 'power' | 'fieldOn' | 'fieldOff'
  | CombatSfx;

/**
 * Combat sounds (Enemy Milestone 1). No recorded files exist for these yet, so they
 * are never fetched: they always play the synthesised placeholder below. Listed as
 * missing assets in ASSET_MANIFEST.md.
 */
export type CombatSfx = 'swing' | 'enemyHit' | 'enemyDefeat' | 'enemyWarn' | 'enemyTelegraph' | 'enemyLunge' | 'playerHurt' | 'encounterClear' | 'wispFade' | 'wispReturn' | 'thornBurst'
  | 'skillPulse' | 'skillHeavy' | 'skillVine' | 'skillField' | 'skillGuard' | 'guardStop' | 'turretShot'
  | 'crystalUp' | 'crystalBreak' | 'droneShot' | 'droneOff' | 'droneOn'
  | 'bell' | 'phantomSplit' | 'echoPop' | 'steam' | 'overload'
  | 'guardianWake' | 'guardianSlam' | 'guardianWave' | 'guardianOpen' | 'guardianBlock' | 'guardianPhase' | 'guardianFall' | 'spearFree' | 'spearClaim';
export const COMBAT_SFX: readonly CombatSfx[] = ['swing', 'enemyHit', 'enemyDefeat', 'enemyWarn', 'enemyTelegraph', 'enemyLunge', 'playerHurt', 'encounterClear', 'wispFade', 'wispReturn', 'thornBurst',
  'skillPulse', 'skillHeavy', 'skillVine', 'skillField', 'skillGuard', 'guardStop', 'turretShot',
  'crystalUp', 'crystalBreak', 'droneShot', 'droneOff', 'droneOn',
  'bell', 'phantomSplit', 'echoPop', 'steam', 'overload',
  'guardianWake', 'guardianSlam', 'guardianWave', 'guardianOpen', 'guardianBlock', 'guardianPhase', 'guardianFall', 'spearFree', 'spearClaim'];

export const SFX_NAMES: readonly Sfx[] = [
  'jump', 'land', 'shiftPast', 'shiftPresent', 'deny', 'checkpoint', 'solve', 'ui',
  'echoOn', 'echoOff', 'awaken', 'stone', 'wrong', 'door', 'collect', 'dormant',
  'switch', 'recruit', 'grow', 'power', 'fieldOn', 'fieldOff',
];

/** Per-sound mix trims on top of the loudness-matched files (1 = as mastered). */
const SFX_TRIM: Partial<Record<Sfx, number>> = {
  jump: 0.45, land: 0.5, ui: 0.45, deny: 0.6, switch: 0.6,
  echoOff: 0.55, dormant: 0.6, collect: 0.8, fieldOff: 0.8,
};

export const MUSIC_FILE = 'audio/music/adventure-theme.mp3';
/** Plays instead of the adventure music while a fight is on. Loaded only by levels that have fights. */
export const BATTLE_FILE = 'audio/music/battle-theme.mp3';
export const AMBIENCE_FILE = 'audio/ambience/forest-loop.mp3';
export const sfxFile = (name: Sfx): string => `audio/sfx/${name}.mp3`;

/** Plays one buffer forever, each pass crossfading into the next. */
class LoopPlayer {
  private timer: ReturnType<typeof setInterval> | null = null;
  private next = 0;
  private live: { src: AudioBufferSourceNode; gain: GainNode }[] = [];

  constructor(
    private ctx: AudioContext,
    private buf: AudioBuffer,
    private out: AudioNode,
    private overlap: number,
  ) {}

  start(): void {
    this.next = this.ctx.currentTime + 0.05;
    this.pump();
    // Keep one full pass scheduled ahead, so timer throttling in a background
    // tab never leaves a gap.
    this.timer = setInterval(() => this.pump(), 1000);
  }

  private pump(): void {
    const period = Math.max(1, this.buf.duration - this.overlap);
    while (this.next < this.ctx.currentTime + this.buf.duration + 1) {
      this.spawn(this.next);
      this.next += period;
    }
  }

  private spawn(when: number): void {
    const d = this.buf.duration;
    const o = Math.min(this.overlap, d / 3);
    const src = this.ctx.createBufferSource();
    src.buffer = this.buf;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(1, when + o);
    gain.gain.setValueAtTime(1, when + d - o);
    gain.gain.linearRampToValueAtTime(0, when + d);
    src.connect(gain).connect(this.out);
    src.start(when);
    src.stop(when + d + 0.05);
    const entry = { src, gain };
    this.live.push(entry);
    src.onended = () => {
      gain.disconnect();
      this.live = this.live.filter((e) => e !== entry);
    };
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const { src } of this.live) {
      try { src.stop(); } catch { /* already stopped */ }
    }
    this.live = [];
  }
}

export interface AudioState {
  unlocked: boolean;
  sfxLoaded: number;
  sfxFailed: number;
  music: 'file' | 'synth' | 'loading' | 'off';
  ambience: 'file' | 'loading' | 'off' | 'failed';
  battle: 'ready' | 'playing' | 'off';
  era: 'past' | 'present';
  lastPlayed: { name: Sfx; via: 'file' | 'synth' } | null;
}

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private bedFilter: BiquadFilterNode | null = null;
  private bedShelf: BiquadFilterNode | null = null;
  private musicSub: GainNode | null = null;
  private ambSub: GainNode | null = null;
  private exploreGain: GainNode | null = null;
  private battleGain: GainNode | null = null;
  private battleLoop: LoopPlayer | null = null;
  private wantBattle = false;
  private wantBattleFile = false;
  private calmTimer: ReturnType<typeof setTimeout> | null = null;
  private synthPad: { osc: OscillatorNode[]; filter: BiquadFilterNode } | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private failed = new Set<string>();
  private loops: LoopPlayer[] = [];
  private wantBed = false;
  private musicMode: AudioState['music'] = 'off';
  private ambMode: AudioState['ambience'] = 'off';
  private past = false;
  private lastPlayed: AudioState['lastPlayed'] = null;
  sfxVolume = 0.8;
  musicVolume = 0.7;

  constructor(private baseUrl: string = import.meta.env?.BASE_URL ?? './') {}

  /** Silence everything while the game is hidden; carry on when it returns. */
  setSuspended(hidden: boolean): void {
    if (!this.ctx) return;
    void (hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
  }

  /** Must be called from a user gesture (browser autoplay policy). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.sfxGain = ctx.createGain();
    this.musicGain = ctx.createGain();
    this.sfxGain.connect(ctx.destination);
    this.musicGain.connect(ctx.destination);
    // Bed chain: music/ambience → low-shelf → low-pass → music volume.
    this.bedShelf = ctx.createBiquadFilter();
    this.bedShelf.type = 'lowshelf';
    this.bedShelf.frequency.value = 320;
    this.bedFilter = ctx.createBiquadFilter();
    this.bedFilter.type = 'lowpass';
    this.bedFilter.Q.value = 0.5;
    this.bedShelf.connect(this.bedFilter).connect(this.musicGain);
    this.musicSub = ctx.createGain();
    this.musicSub.gain.value = 0.75;
    this.ambSub = ctx.createGain();
    this.ambSub.gain.value = 0.6;
    this.musicSub.connect(this.bedShelf);
    this.exploreGain = ctx.createGain();
    this.exploreGain.connect(this.musicSub);
    this.battleGain = ctx.createGain();
    this.battleGain.gain.value = 0;
    this.battleGain.connect(this.musicSub);
    this.ambSub.connect(this.bedShelf);
    this.applyEraFilter(true);
    this.applyVolumes();
    void this.loadAll();
  }

  private async loadOne(path: string): Promise<AudioBuffer | null> {
    const ctx = this.ctx;
    if (!ctx) return null;
    try {
      // bytes the loading screen already downloaded are decoded straight away
      let data = (await takePreloaded(`audio:${path}`)) ?? null;
      if (!data) {
        const res = await fetch(this.baseUrl + path);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        data = await res.arrayBuffer();
      }
      // Promise form with callback fallback for older WebKit.
      const buf = await new Promise<AudioBuffer>((resolve, reject) => {
        const p = ctx.decodeAudioData(data, resolve, reject);
        if (p && typeof p.then === 'function') p.then(resolve, reject);
      });
      this.buffers.set(path, buf);
      return buf;
    } catch (err) {
      this.failed.add(path);
      console.warn(`[audio] ${path} unavailable, using synth fallback`, err);
      return null;
    }
  }

  private async loadAll(): Promise<void> {
    // Short SFX first (they are needed immediately), then the long bed files.
    await Promise.all(SFX_NAMES.map((n) => this.loadOne(sfxFile(n))));
    await Promise.all([this.loadOne(MUSIC_FILE), this.loadOne(AMBIENCE_FILE)]);
    if (this.wantBed) this.startBed();
    if (this.wantBattleFile) await this.loadBattle();
  }

  /** The level has fights: have their music decoded before the first one. */
  prepareBattle(): void {
    this.wantBattleFile = true;
    if (this.ctx && this.wantBed && this.musicMode === 'file') void this.loadBattle();
  }

  private async loadBattle(): Promise<void> {
    if (!this.buffers.has(BATTLE_FILE) && !this.failed.has(BATTLE_FILE)) await this.loadOne(BATTLE_FILE);
    if (this.wantBattle) this.startBattle();
  }

  /** A fight begins or ends: the two tracks cross-fade. Call it every frame; it acts on changes only. */
  setBattle(on: boolean): void {
    if (on === this.wantBattle) return;
    this.wantBattle = on;
    if (this.calmTimer) { clearTimeout(this.calmTimer); this.calmTimer = null; }
    if (on) this.startBattle();
    else this.calmTimer = setTimeout(() => this.endBattle(), 1200); // let the last blow land first
  }

  private fade(g: GainNode | null, to: number, seconds: number): void {
    if (g && this.ctx) g.gain.setTargetAtTime(to, this.ctx.currentTime, seconds / 3);
  }

  private startBattle(): void {
    const buf = this.buffers.get(BATTLE_FILE);
    if (!this.ctx || !this.battleGain || !buf || !this.exploreGain) return; // no file: the adventure music plays on
    if (!this.battleLoop) {
      this.battleLoop = new LoopPlayer(this.ctx, buf, this.battleGain, 3);
      this.battleLoop.start();
    }
    this.fade(this.exploreGain, 0, 1);
    this.fade(this.battleGain, 1, 0.6);
  }

  private endBattle(): void {
    this.fade(this.battleGain, 0, 2.5);
    this.fade(this.exploreGain, 1, 3);
    this.calmTimer = setTimeout(() => { this.battleLoop?.stop(); this.battleLoop = null; this.calmTimer = null; }, 4000);
  }

  applyVolumes(): void {
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxVolume * 0.9;
    if (this.musicGain) this.musicGain.gain.value = this.musicVolume * 0.45;
  }

  setVolumes(music: number, sfx: number): void {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    this.applyVolumes();
  }

  /** Start the music + forest ambience bed (as soon as the files are ready). */
  startAmbience(): void {
    if (!this.ctx) return;
    if (this.wantBed) return;
    this.wantBed = true;
    const pending = [MUSIC_FILE, AMBIENCE_FILE].some((p) => !this.buffers.has(p) && !this.failed.has(p));
    if (pending) {
      this.musicMode = 'loading';
      this.ambMode = 'loading';
      return; // loadAll() calls startBed() when done
    }
    this.startBed();
  }

  private startBed(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicSub || !this.ambSub || this.loops.length || this.synthPad) return;
    const music = this.buffers.get(MUSIC_FILE);
    const amb = this.buffers.get(AMBIENCE_FILE);
    if (music) {
      const l = new LoopPlayer(ctx, music, this.exploreGain ?? this.musicSub, 5);
      l.start();
      this.loops.push(l);
      this.musicMode = 'file';
    } else {
      this.startSynthPad();
      this.musicMode = 'synth';
    }
    if (amb) {
      const l = new LoopPlayer(ctx, amb, this.ambSub, 2);
      l.start();
      this.loops.push(l);
      this.ambMode = 'file';
    } else {
      this.ambMode = 'failed';
    }
  }

  /** Fallback: the original synthesised pad, used only if the music file fails. */
  private startSynthPad(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || this.synthPad) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = this.past ? 1600 : 700;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.27; // the pad was mixed for the old, lower music gain
    filter.connect(padGain).connect(this.musicGain);
    const freqs = [110, 164.81, 220, 277.18];
    const osc = freqs.map((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'triangle' : 'sine';
      o.frequency.value = f;
      o.detune.value = (this.past ? 700 : 0) + (i - 1.5) * 6;
      const g = ctx.createGain();
      g.gain.value = 0.25;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07 + i * 0.03;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.18;
      lfo.connect(lfoGain).connect(g.gain);
      lfo.start();
      o.connect(g).connect(filter);
      o.start();
      return o;
    });
    this.synthPad = { osc, filter };
  }

  /** Warm, slightly muffled bed in the Past; open and clear in the Present. */
  setEra(past: boolean): void {
    this.past = past;
    this.applyEraFilter(false);
  }

  private applyEraFilter(immediate: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.bedFilter || !this.bedShelf) return;
    const now = ctx.currentTime;
    const tc = immediate ? 0.001 : 0.35;
    this.bedFilter.frequency.setTargetAtTime(this.past ? 2400 : 18000, now, tc);
    this.bedShelf.gain.setTargetAtTime(this.past ? 4 : 0, now, tc);
    if (this.synthPad) {
      this.synthPad.filter.frequency.setTargetAtTime(this.past ? 1600 : 700, now, 0.4);
      this.synthPad.osc.forEach((o, i) => o.detune.setTargetAtTime((this.past ? 700 : 0) + (i - 1.5) * 6, now, 0.6));
    }
  }

  /** One small bell for each light in a row: every next one is a step higher. */
  chime(step: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain || this.sfxVolume <= 0) return;
    const scale = [0, 2, 4, 7, 9], k = Math.min(step, 12), f = 587 * 2 ** ((scale[k % 5] + 12 * Math.floor(k / 5)) / 12), t = ctx.currentTime;
    for (const [mul, vol, len] of [[1, 0.11, 0.5], [2, 0.04, 0.32]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f * mul;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
      o.connect(g).connect(this.sfxGain);
      o.onended = () => g.disconnect();
      o.start(t); o.stop(t + len + 0.02);
    }
  }

  play(name: Sfx): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain || this.sfxVolume <= 0) return;
    const buf = this.buffers.get(sfxFile(name));
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = SFX_TRIM[name] ?? 1;
      src.connect(g).connect(this.sfxGain);
      src.onended = () => g.disconnect();
      src.start();
      this.lastPlayed = { name, via: 'file' };
      return;
    }
    this.playSynth(name);
    this.lastPlayed = { name, via: 'synth' };
  }

  /** Read-only snapshot for the debug handle and E2E tests. */
  state(): AudioState {
    return {
      unlocked: !!this.ctx,
      sfxLoaded: SFX_NAMES.filter((n) => this.buffers.has(sfxFile(n))).length,
      sfxFailed: SFX_NAMES.filter((n) => this.failed.has(sfxFile(n))).length,
      music: this.musicMode,
      ambience: this.ambMode,
      battle: this.battleLoop && this.wantBattle ? 'playing' : this.buffers.has(BATTLE_FILE) ? 'ready' : 'off',
      era: this.past ? 'past' : 'present',
      lastPlayed: this.lastPlayed,
    };
  }

  /** Original synthesised placeholders, kept as the loading/failure fallback. */
  private playSynth(name: Sfx): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const tone = (type: OscillatorType, f0: number, f1: number, dur: number, vol = 0.5, delay = 0) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t + delay);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + delay + dur);
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.exponentialRampToValueAtTime(vol * 0.55, t + delay + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
      o.connect(g).connect(this.sfxGain!);
      o.start(t + delay);
      o.stop(t + delay + dur + 0.05);
    };
    switch (name) {
      case 'jump': tone('square', 260, 520, 0.12, 0.12); break;
      case 'land': tone('sine', 140, 60, 0.12, 0.3); break;
      case 'shiftPast': tone('sine', 220, 880, 0.5, 0.35); tone('triangle', 330, 1320, 0.6, 0.2, 0.05); break;
      case 'shiftPresent': tone('sine', 880, 220, 0.5, 0.35); tone('triangle', 1320, 330, 0.6, 0.2, 0.05); break;
      case 'deny': tone('square', 160, 120, 0.18, 0.15); tone('square', 150, 110, 0.18, 0.15, 0.12); break;
      case 'checkpoint': tone('triangle', 660, 660, 0.15, 0.25); tone('triangle', 990, 990, 0.25, 0.25, 0.1); break;
      case 'solve': [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.35, 0.25, i * 0.11)); break;
      case 'ui': tone('sine', 900, 1200, 0.06, 0.15); break;
      case 'echoOn': tone('sine', 520, 1560, 0.7, 0.18); tone('sine', 524, 1572, 0.8, 0.14, 0.04); tone('triangle', 1040, 2080, 0.5, 0.06, 0.12); break;
      case 'echoOff': tone('sine', 1300, 480, 0.45, 0.12); break;
      case 'awaken': [392, 523, 659, 784, 1046].forEach((f, i) => tone('sine', f, f * 1.003, 0.9, 0.16, i * 0.09)); break;
      case 'stone': tone('triangle', 330, 330, 0.5, 0.22); tone('sine', 660, 660, 0.7, 0.12, 0.02); break;
      case 'wrong': tone('sawtooth', 220, 110, 0.4, 0.1); tone('sine', 140, 70, 0.5, 0.2, 0.05); break;
      case 'door': tone('sine', 70, 45, 1.6, 0.4); tone('triangle', 110, 80, 1.4, 0.12, 0.1); [523, 784, 1046].forEach((f, i) => tone('sine', f, f, 0.6, 0.12, 0.5 + i * 0.12)); break;
      case 'collect': tone('sine', 880, 880, 0.25, 0.18); tone('sine', 1320, 1320, 0.4, 0.14, 0.08); tone('sine', 1760, 1760, 0.5, 0.08, 0.16); break;
      case 'dormant': tone('sine', 180, 160, 0.35, 0.16); break;
      case 'switch': tone('triangle', 440, 880, 0.18, 0.16); tone('sine', 660, 1320, 0.3, 0.1, 0.08); break;
      case 'recruit': [330, 440, 554, 660].forEach((f, i) => tone('triangle', f, f, 0.5, 0.14, i * 0.1)); break;
      case 'grow': tone('sine', 120, 360, 0.9, 0.22); tone('triangle', 240, 720, 0.7, 0.08, 0.15); break;
      case 'power': tone('sawtooth', 60, 220, 0.8, 0.08); tone('square', 880, 880, 0.08, 0.06, 0.7); tone('sine', 440, 660, 0.5, 0.12, 0.75); break;
      case 'fieldOn': tone('sine', 300, 150, 0.8, 0.2); tone('sine', 602, 301, 0.9, 0.1, 0.05); break;
      case 'fieldOff': tone('sine', 150, 300, 0.4, 0.1); break;
      // combat placeholders (synth only, see COMBAT_SFX)
      case 'swing': tone('triangle', 900, 300, 0.12, 0.12); tone('sine', 1800, 600, 0.1, 0.05, 0.01); break;
      case 'skillPulse': tone('sine', 520, 130, 0.45, 0.26); tone('triangle', 1040, 260, 0.4, 0.09, 0.02); break;
      case 'skillHeavy': tone('triangle', 1200, 180, 0.28, 0.18); tone('sine', 240, 80, 0.35, 0.24, 0.05); break;
      case 'skillVine': tone('triangle', 180, 420, 0.4, 0.14); tone('sine', 360, 700, 0.35, 0.1, 0.08); break;
      case 'skillField': tone('sine', 740, 370, 0.8, 0.12); tone('sine', 746, 373, 0.8, 0.1, 0.03); break;
      case 'skillGuard': tone('sine', 440, 880, 0.22, 0.16); tone('triangle', 660, 1320, 0.3, 0.07, 0.04); break;
      case 'guardStop': tone('triangle', 1568, 1175, 0.22, 0.2); tone('sine', 392, 392, 0.3, 0.14, 0.01); break;
      case 'turretShot': tone('square', 980, 420, 0.09, 0.06); break;
      case 'enemyHit': tone('sine', 660, 990, 0.1, 0.22); tone('triangle', 1320, 1980, 0.14, 0.08, 0.02); break;
      case 'enemyDefeat': [880, 1175, 1568].forEach((f, i) => tone('sine', f, f * 1.5, 0.35, 0.12, i * 0.06)); tone('sine', 220, 110, 0.5, 0.12); break;
      case 'enemyWarn': tone('sine', 90, 60, 1.1, 0.3); tone('triangle', 440, 520, 0.9, 0.05, 0.2); break;
      case 'enemyTelegraph': tone('sawtooth', 180, 420, 0.5, 0.06); tone('sine', 360, 840, 0.55, 0.1); break;
      case 'enemyLunge': tone('square', 300, 90, 0.16, 0.08); break;
      case 'playerHurt': tone('sine', 300, 120, 0.3, 0.3); tone('square', 140, 90, 0.2, 0.06, 0.03); break;
      case 'encounterClear': [523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.4, 0.18, i * 0.12)); break;
      case 'wispFade': tone('sine', 880, 440, 0.35, 0.07); tone('triangle', 1320, 660, 0.3, 0.04, 0.05); break;
      case 'wispReturn': tone('sine', 440, 990, 0.25, 0.07); break;
      case 'guardianWake': tone('sine', 55, 82, 1.7, 0.36); tone('triangle', 110, 165, 1.5, 0.1, 0.2); [330, 392, 494].forEach((f, i) => tone('sine', f, f, 0.9, 0.07, 0.7 + i * 0.18)); break;
      case 'guardianSlam': tone('sine', 120, 38, 0.5, 0.42); tone('square', 90, 45, 0.22, 0.08); break;
      case 'guardianWave': tone('sine', 260, 90, 0.7, 0.14); tone('triangle', 520, 180, 0.6, 0.06, 0.05); break;
      case 'guardianOpen': tone('sine', 784, 1175, 0.28, 0.13); tone('triangle', 1175, 1568, 0.3, 0.06, 0.08); break;
      case 'guardianBlock': tone('square', 240, 200, 0.07, 0.08); tone('triangle', 1500, 1300, 0.12, 0.08); break;
      case 'guardianPhase': tone('sine', 98, 49, 0.9, 0.3); [440, 554, 659].forEach((f, i) => tone('triangle', f, f * 0.5, 0.5, 0.09, i * 0.1)); break;
      case 'guardianFall': tone('sine', 110, 36, 1.5, 0.36); [659, 554, 440, 330].forEach((f, i) => tone('sine', f, f * 0.9, 0.6, 0.09, i * 0.2)); break;
      case 'spearFree': [523, 784, 1046, 1568].forEach((f, i) => tone('sine', f, f, 1.1, 0.12, i * 0.12)); break;
      case 'spearClaim': [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone('sine', f, f * 1.003, 1.2, 0.13, i * 0.1)); tone('sine', 98, 196, 1.4, 0.2); break;
      case 'bell': [523, 1046, 1396, 2093].forEach((f, i) => tone('sine', f, f * 0.998, 2.4 - i * 0.45, 0.16 / (i + 1))); break;
      case 'phantomSplit': [440, 466, 494].forEach((f, i) => tone('sine', f, f * 1.8, 0.7, 0.07, i * 0.07)); break;
      case 'echoPop': tone('sine', 900, 1700, 0.12, 0.12); tone('triangle', 450, 220, 0.2, 0.05, 0.02); break;
      case 'steam': tone('sawtooth', 2600, 900, 0.5, 0.035); tone('sawtooth', 3100, 1300, 0.55, 0.025, 0.02); tone('sine', 90, 50, 0.4, 0.22); break;
      case 'overload': tone('square', 120, 960, 0.3, 0.07); tone('sawtooth', 60, 40, 0.8, 0.12, 0.25); tone('sine', 1400, 300, 0.5, 0.1, 0.25); break;
      case 'crystalUp': [660, 880, 1175].forEach((f, i) => tone('triangle', f, f * 1.2, 0.3, 0.09, i * 0.05)); break;
      case 'crystalBreak': [1760, 1320, 990, 740].forEach((f, i) => tone('triangle', f, f * 0.6, 0.22, 0.09, i * 0.03)); tone('square', 200, 80, 0.12, 0.05); break;
      case 'droneShot': tone('square', 760, 190, 0.2, 0.08); tone('sine', 1200, 300, 0.25, 0.08); break;
      case 'droneOff': tone('sawtooth', 420, 50, 0.7, 0.08); tone('sine', 220, 55, 0.8, 0.16); break;
      case 'droneOn': tone('sine', 110, 440, 0.5, 0.1); tone('square', 880, 880, 0.06, 0.05, 0.5); break;
      case 'thornBurst': tone('sawtooth', 220, 70, 0.22, 0.09); tone('square', 520, 160, 0.12, 0.05); break;
    }
  }
}
