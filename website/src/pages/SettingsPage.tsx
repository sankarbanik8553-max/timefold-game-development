import { isNativeApp } from '../services/display/native';
import { useEffect, useState } from 'react';
import { setMusicVolume } from '../services/audio/lobbyMusic';
import { onSoundChange, play, setSound, soundOn } from '../services/audio/sfx';
import { useGameSave, setGameSave } from '../services/game/useGameSave';
import { writeGameSettings, type GameSettings } from '../services/game/gameSave';
import { fullscreenSupported, isFullscreen, onFullscreenChange, toggleFullscreen } from '../services/display/fullscreen';

type Opt<T> = { value: T; label: string };

function Seg<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: Opt<T>[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={name} data-setting={name}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} data-value={o.value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

const TABS = ['Audio', 'Graphics', 'Controls', 'Comfort', 'About'] as const;

const pct = (v: number) => `${Math.round(v * 100)}%`;

/**
 * Settings are the game's own settings (stored in its save in this browser), so a change here is what the
 * game uses the next time it starts; the lobby also follows Graphics and Reduce motion.
 */
export function SettingsPage() {
  const [sound, setS] = useState(soundOn());
  useEffect(() => onSoundChange(setS), []);
  const [full, setFull] = useState(isFullscreen());
  useEffect(() => onFullscreenChange(setFull), []);
  const { view, ready } = useGameSave();
  const [s, setLocal] = useState<GameSettings>(view.settings);
  const [status, setStatus] = useState('');
  // Short screens (phones) show one group at a time; larger ones show them all side by side.
  const [tab, setTab] = useState<(typeof TABS)[number]>('Audio');
  const on = (t: (typeof TABS)[number]) => `set-group frame${tab === t ? ' on' : ''}`;
  useEffect(() => { if (ready) setLocal(view.settings); }, [ready, view.settings]);

  const save = async (patch: Partial<GameSettings>) => {
    setLocal((cur) => ({ ...cur, ...patch }));
    try {
      setGameSave(await writeGameSettings(patch));
      setStatus('Saved in this browser — the game uses it next time it starts.');
    } catch {
      setStatus('Could not save: this browser is blocking storage.');
    }
  };

  return (
    <main className="page settings-page" data-testid="settings">
      <div className="set-tabs" role="group" aria-label="Settings groups">
        {TABS.map((t) => <button key={t} type="button" aria-pressed={tab === t} data-set-tab={t} onClick={() => { play('tap'); setTab(t); }}>{t}</button>)}
      </div>
      <p className="set-status" role="status" data-testid="settings-status">{status}</p>
      <div className="set-grid">

      <section className={on('Audio')} aria-labelledby="set-audio">
        <h2 id="set-audio">Audio</h2>
        <div className="set-row">
          <label htmlFor="music">Music volume · {pct(s.musicVolume)}</label>
          <input id="music" type="range" min={0} max={1} step={0.05} value={s.musicVolume} data-setting="musicVolume"
            onChange={(e) => { setMusicVolume(Number(e.target.value)); setLocal({ ...s, musicVolume: Number(e.target.value) }); }} onPointerUp={() => save({ musicVolume: s.musicVolume })} onKeyUp={() => save({ musicVolume: s.musicVolume })} />
        </div>
        <div className="set-row">
          <label htmlFor="sfx">Sound effects volume · {pct(s.sfxVolume)}</label>
          <input id="sfx" type="range" min={0} max={1} step={0.05} value={s.sfxVolume} data-setting="sfxVolume"
            onChange={(e) => setLocal({ ...s, sfxVolume: Number(e.target.value) })} onPointerUp={() => save({ sfxVolume: s.sfxVolume })} onKeyUp={() => save({ sfxVolume: s.sfxVolume })} />
        </div>
        <div className="set-row">
          <span className="set-label">Lobby music, sounds and voices</span>
          <Seg name="sound" value={sound ? 'on' : 'off'} options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
            onChange={(v) => { setSound(v === 'on'); if (v === 'on') play('tap'); }} />
          <p className="muted">Everything you hear in the lobby. The game's own sound follows the two sliders above.</p>
        </div>
      </section>

      <section className={on('Graphics')} aria-labelledby="set-gfx">
        <h2 id="set-gfx">Graphics</h2>
        <div className="set-row">
          <span className="set-label">Quality</span>
          <Seg name="graphics" value={s.graphics} onChange={(v) => save({ graphics: v })}
            options={[{ value: 'auto', label: 'Auto' }, { value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }]} />
          <p className="muted">Low suits older phones: fewer effects, no shadows, and the lobby loads only your party.</p>
        </div>
      </section>

      <section className={on('Graphics')} aria-labelledby="set-display">
        <h2 id="set-display">Display</h2>
        {!isNativeApp() && <><div className="set-row">
          <span className="set-label">Full screen (this website)</span>
          {fullscreenSupported()
            ? <Seg name="fullscreen" value={full ? 'on' : 'off'} onChange={(v) => { if ((v === 'on') !== full) { play('tap'); void toggleFullscreen(); } }}
                options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
            : <span className="muted small" data-testid="fullscreen-unavailable">Not available in this browser or embedded view</span>}
        </div>
        <p className="muted small">Full screen ends when you open the game; the game has its own full-screen button (bottom right). Press Esc to leave.</p></>}
        <div className="set-row">
          <span className="set-label">Character style in the game</span>
          <Seg name="characterStyle" value={s.characterStyle} onChange={(v) => save({ characterStyle: v })}
            options={[{ value: 'sculpted', label: 'Sculpted 3D' }, { value: 'classic', label: 'Classic' }]} />
        </div>
        <div className="set-row">
          <span className="set-label">Past Self when replaying a level</span>
          <Seg name="pastSelf" value={s.pastSelf ? 'on' : 'off'} onChange={(v) => save({ pastSelf: v === 'on' })}
            options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
          <p className="muted">The glowing echo of your best run, which you can race. It never blocks you.</p>
        </div>
      </section>

      <section className={on('Controls')} aria-labelledby="set-controls">
        <h2 id="set-controls">Controls</h2>
        <div className="set-row">
          <span className="set-label">On-screen touch controls</span>
          <Seg name="showTouchControls" value={s.showTouchControls} onChange={(v) => save({ showTouchControls: v })}
            options={[{ value: 'auto', label: 'Auto' }, { value: 'on', label: 'Always' }, { value: 'off', label: 'Never' }]} />
        </div>
        <div className="set-row">
          <label htmlFor="cam">Camera sensitivity · {s.cameraSensitivity.toFixed(2)}×</label>
          <input id="cam" type="range" min={0.5} max={1.5} step={0.05} value={s.cameraSensitivity} data-setting="cameraSensitivity"
            onChange={(e) => setLocal({ ...s, cameraSensitivity: Number(e.target.value) })} onPointerUp={() => save({ cameraSensitivity: s.cameraSensitivity })} onKeyUp={() => save({ cameraSensitivity: s.cameraSensitivity })} />
        </div>
      </section>

      <section className={on('About')} aria-labelledby="set-lang">
        <h2 id="set-lang">Language</h2>
        <div className="set-row">
          <span className="set-label">Language</span>
          <span data-testid="language">English</span>
          <p className="muted">English is the only language available so far.</p>
        </div>
      </section>

      <section className={on('Comfort')} aria-labelledby="set-a11y">
        <h2 id="set-a11y">Accessibility</h2>
        <div className="set-row">
          <span className="set-label">Reduce motion</span>
          <Seg name="reduceMotion" value={s.reduceMotion ? 'on' : 'off'} onChange={(v) => save({ reduceMotion: v === 'on' })}
            options={[{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }]} />
          <p className="muted">Calms camera drift and effects in the game and the lobby.</p>
        </div>
        <div className="set-row">
          <label htmlFor="text">Text speed · {s.textSpeed.toFixed(1)}×</label>
          <input id="text" type="range" min={0.5} max={3} step={0.1} value={s.textSpeed} data-setting="textSpeed"
            onChange={(e) => setLocal({ ...s, textSpeed: Number(e.target.value) })} onPointerUp={() => save({ textSpeed: s.textSpeed })} onKeyUp={() => save({ textSpeed: s.textSpeed })} />
        </div>
      </section>
      <section className={on('About')} aria-labelledby="set-about">
        <h2 id="set-about">About</h2>
        <p className="muted small">Settings and progress are stored on this device only; they do not sync between devices.</p>
        <p className="muted small">Map art, portraits, icons, music and voices by ElevenLabs, 3D characters by Meshy (AI-generated).</p>
      </section>
      </div>
    </main>
  );
}
