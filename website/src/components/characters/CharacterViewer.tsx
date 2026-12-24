import { useCallback, useEffect, useRef, useState } from 'react';
import type { CharacterRecord } from '../../characters/CharacterData';
import type { ModelStage } from '../../characters/ModelStage';
import { modelUrl } from '../../characters/modelUrl';
import { useHeroSpeech } from '../../characters/useHeroSpeech';
import { SpokenLine } from './SpokenLine';

type GlState = 'init' | 'ok' | 'none';
type LoadState = 'loading' | 'ready' | 'error';

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The hero in the middle of the scene: a rigged 3D model (three.js, loaded when needed). Drag to turn,
 * tap to hear them speak while they show their power. Choosing a hero makes them introduce themselves.
 * The portrait stands in while the model loads and where WebGL is unavailable; tapping it works too.
 */
export function CharacterViewer({ c }: { c: CharacterRecord }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<ModelStage | null>(null);
  const [gl, setGl] = useState<GlState>('init');
  const [load, setLoad] = useState<LoadState>('loading');
  const [clips, setClips] = useState<string[]>([]);
  const { said, speak } = useHeroSpeech(c.id, useCallback(() => stageRef.current, []));
  const speakRef = useRef(speak);
  speakRef.current = speak;

  // One renderer for the life of the page.
  useEffect(() => {
    let cancelled = false;
    let stage: ModelStage | null = null;
    import('../../characters/ModelStage')
      .then(({ ModelStage }) => {
        if (cancelled || !hostRef.current) return;
        try { stage = new ModelStage(hostRef.current, reducedMotion(), () => speakRef.current()); stageRef.current = stage; setGl('ok'); }
        catch { setGl('none'); }
      })
      .catch(() => { if (!cancelled) setGl('none'); });
    return () => { cancelled = true; stage?.dispose(); stageRef.current = null; };
  }, []);

  // Load the chosen hero, then let them introduce themselves.
  useEffect(() => {
    if (gl === 'init') return;
    let alive = true;
    const intro = () => { if (alive) speakRef.current(); };
    if (gl === 'none') { intro(); return () => { alive = false; }; }
    setLoad('loading');
    stageRef.current!.load(c.id, modelUrl(c), c.accent)
      .then((names) => { if (!alive) return; setClips(names); setLoad('ready'); intro(); })
      .catch((e: unknown) => { if (alive && (e as Error)?.name !== 'AbortError') { setLoad('error'); intro(); } });
    return () => { alive = false; };
  }, [c, gl]);

  const state = gl === 'none' ? 'nowebgl' : gl === 'init' ? 'loading' : load;
  const showModel = state === 'ready';
  return (
    <section className="showcase" style={{ ['--accent' as string]: c.accent }} aria-label={`${c.name} showcase`} data-testid="showcase" data-state={state} data-clips={clips.join(' ')}>
      <div className="stage-3d" ref={hostRef} data-testid="stage-3d" />
      {!showModel && (
        <button type="button" className="stage-portrait" onClick={speak} aria-label={`Hear ${c.name}`}><img key={c.id} src={c.portrait} alt="" /></button>
      )}
      {showModel && <button type="button" className="sr-only" onClick={speak} data-testid="speak">Hear {c.name}</button>}
      <SpokenLine said={said} name={c.name} />
    </section>
  );
}
