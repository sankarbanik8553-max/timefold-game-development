import { useEffect, useRef, useState } from 'react';
import type { CharacterRecord } from '../../characters/CharacterData';
import { dialogueFor, PROFILE_KEYS } from '../../characters/CharacterDialogue';
import type { ModelStage, ViewMode } from '../../characters/ModelStage';
import { modelUrl } from '../../characters/modelUrl';
import { onLineRequest, playLine, readingMs, requestLine, stopLine, type LineRequest } from '../../characters/VoicePlayer';
import { soundOn } from '../../services/audio/sfx';
import { BackIcon, CubeIcon, NextIcon, PlayIcon } from '../navigation/icons';
import { TierBadge } from './TierBadge';

const VIEWS: { id: ViewMode; label: string }[] = [
  { id: 'default', label: 'Full body' },
  { id: 'closeup', label: 'Close-up' },
  { id: 'turntable', label: 'Turntable' },
];

type GlState = 'init' | 'ok' | 'none';
type LoadState = 'loading' | 'ready' | 'error';
interface Subtitle { text: string; category: string; muted: boolean }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Centre showcase: the character's rigged 3D model (three.js, loaded lazily), drag to rotate, with view
 * presets. Opening a profile makes the character introduce themselves: the talk animation plays with a
 * subtitle, and the ElevenLabs recording plays when site sound is on (or whenever Play Voice is pressed).
 * The painted portrait stays as the fallback while loading and when WebGL is unavailable.
 */
export function CharacterViewer({ c, onPrev, onNext }: { c: CharacterRecord; onPrev: () => void; onNext: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<ModelStage | null>(null);
  const tokenRef = useRef(0);
  const lastKeyRef = useRef<string | null>(null);
  const [gl, setGl] = useState<GlState>('init');
  const [load, setLoad] = useState<LoadState>('loading');
  const [clips, setClips] = useState<string[]>([]);
  const [mode, setMode] = useState<ViewMode>('default');
  const [sub, setSub] = useState<Subtitle | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const lines = dialogueFor(c.id);
  const hasVoice = c.voice.status === 'generated' && lines.length > 0;

  // One renderer for the life of the showcase.
  useEffect(() => {
    let cancelled = false;
    let stage: ModelStage | null = null;
    import('../../characters/ModelStage')
      .then(({ ModelStage }) => {
        if (cancelled || !hostRef.current) return;
        try { stage = new ModelStage(hostRef.current, reducedMotion()); stageRef.current = stage; setGl('ok'); }
        catch { setGl('none'); }
      })
      .catch(() => { if (!cancelled) setGl('none'); });
    return () => { cancelled = true; stage?.dispose(); stageRef.current = null; stopLine(); };
  }, []);

  // Speak a requested line: talk gesture + subtitle, audio when allowed.
  useEffect(() => {
    const speak = async (r: LineRequest) => {
      if (r.characterId !== c.id) return;
      const tok = ++tokenRef.current;
      lastKeyRef.current = r.line.key;
      const audible = r.explicit || soundOn();
      setSub({ text: r.line.text, category: r.line.category, muted: !audible });
      setSpeaking(true);
      stageRef.current?.talk(true);
      let played = false;
      if (audible) {
        played = await playLine(c.id, r.line.key).done;
        if (!played && tok === tokenRef.current) setSub((s) => (s ? { ...s, muted: true } : s));
      }
      if (!played && tok === tokenRef.current) await sleep(readingMs(r.line.text));
      if (tok !== tokenRef.current) return;
      stageRef.current?.talk(false);
      setSpeaking(false);
      await sleep(3500);
      if (tok === tokenRef.current) setSub(null);
    };
    const off = onLineRequest((r) => { void speak(r); });
    return () => { off(); };
  }, [c.id]);

  // Load the selected character's model, then introduce them.
  useEffect(() => {
    tokenRef.current++;
    stopLine();
    setSub(null); setSpeaking(false); setClips([]);
    lastKeyRef.current = null;
    if (gl === 'init') return;
    let alive = true;
    const intro = () => { if (alive && hasVoice) requestLine(c.id, 'intro', false); };
    if (gl === 'none') { intro(); return () => { alive = false; }; }
    const stage = stageRef.current!;
    setLoad('loading');
    stage.load(modelUrl(c), c.accent)
      .then((names) => { if (!alive) return; setClips(names); setLoad('ready'); stage.setMode(mode); intro(); })
      .catch((e: unknown) => { if (alive && (e as Error)?.name !== 'AbortError') { setLoad('error'); intro(); } });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.id, gl]);

  const choose = (m: ViewMode) => { setMode(m); stageRef.current?.setMode(m); };

  const audible = speaking && sub !== null && !sub.muted;
  const playVoice = () => {
    if (audible) { tokenRef.current++; stopLine(); stageRef.current?.talk(false); setSpeaking(false); setSub(null); return; }
    const last = lastKeyRef.current;
    const pool = PROFILE_KEYS.filter((k) => k !== last && k !== 'intro');
    // A line shown silently (sound off) is played aloud first; then the intro, then random profile lines.
    const key = speaking && last ? last : last === null ? 'intro' : pool[Math.floor(Math.random() * pool.length)];
    requestLine(c.id, key, true);
  };

  const showModel = gl === 'ok' && load === 'ready';
  const state = gl === 'none' ? 'nowebgl' : gl === 'init' ? 'loading' : load;
  const statusText = {
    loading: 'Loading 3D model…',
    ready: `Real-time 3D model · drag to rotate · ${clips.includes('talk') ? 'idle and talk animations' : 'idle animation'}`,
    error: '3D model could not be loaded — showing the portrait',
    nowebgl: 'This browser has WebGL turned off — showing the portrait',
  }[state];

  return (
    <section className="showcase frame" style={{ ['--accent' as string]: c.accent }} aria-label={`${c.name} showcase`} data-testid="showcase">
      <div className={`stage ${showModel ? 'has-model' : ''}`}>
        <div className="stage-glow" aria-hidden="true" />
        <div className="stage-3d" ref={hostRef} data-testid="stage-3d" />
        {!showModel && (
          <>
            <div className="stage-rings" aria-hidden="true" />
            <img key={c.id} className="stage-portrait" src={c.portrait} alt={`${c.name}, ${c.title} — painted portrait`} />
            <div className="stage-plinth" aria-hidden="true" />
          </>
        )}
        {showModel && <p className="sr-only">{`${c.name} shown as a rotatable 3D model.`}</p>}
        <button type="button" className="stage-nav prev" onClick={onPrev} aria-label="Previous character"><BackIcon /></button>
        <button type="button" className="stage-nav next" onClick={onNext} aria-label="Next character"><NextIcon /></button>
        <div className="stage-name">
          <h2>{c.name}</h2>
          <p>{c.title}</p>
          <TierBadge tier={c.tier} small />
        </div>
        <div className="stage-foot">
          {sub && (
            <div className={`subtitle ${speaking ? 'live' : ''}`} data-testid="subtitle" aria-live="polite">
              <span className="subtitle-who">{c.name}</span>
              <q>{sub.text}</q>
              {sub.muted && <small>Sound is off — press Play Voice to hear {c.name}.</small>}
            </div>
          )}
          <p className={`model-status ${state}`} data-testid="model-status" data-state={state}><CubeIcon /> {statusText}</p>
        </div>
      </div>
      <div className="stage-controls">
        <div className="view-modes" role="group" aria-label="3D view">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" aria-pressed={mode === v.id} disabled={!showModel} onClick={() => choose(v.id)}>{v.label}</button>
          ))}
        </div>
        {hasVoice ? (
          <button type="button" className={`voice-btn ${audible ? 'speaking' : ''}`} onClick={playVoice} data-testid="voice-btn">
            <PlayIcon /> {audible ? 'Stop' : 'Play Voice'} <small>{lines.length} lines</small>
          </button>
        ) : (
          <button type="button" className="voice-btn" disabled data-testid="voice-btn" title="Voice lines have not been recorded for this character yet">
            <PlayIcon /> Play Voice <small>not recorded yet</small>
          </button>
        )}
      </div>
    </section>
  );
}
