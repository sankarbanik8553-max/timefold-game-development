import { useEffect, useState } from 'react';
import type { NavPage, Route } from '../../utils/router';
import { navigate } from '../../utils/router';
import { play, setSound, soundOn, onSoundChange } from '../../services/audio/sfx';
import { BookIcon, ExpandIcon, GearIcon, PeopleIcon, ShrinkIcon, SoundOffIcon, SoundOnIcon } from './icons';
import { fullscreenSupported, isFullscreen, onFullscreenChange, toggleFullscreen } from '../../services/display/fullscreen';

// Exactly three sections, Settings on top. Map, Play and story details live in the lobby and in each section.
const ITEMS: { page: NavPage; label: string; Icon: (p: { className?: string }) => React.ReactElement }[] = [
  { page: 'settings', label: 'Settings', Icon: GearIcon },
  { page: 'chapters', label: 'Chapters', Icon: BookIcon },
  { page: 'characters', label: 'Characters', Icon: PeopleIcon },
];

/** Thin icon rail on the left (names show as tooltips and to screen readers) and the brand/sound header. */
export function NavBar({ route }: { route: Route }) {
  const [sound, setSoundState] = useState(soundOn());
  useEffect(() => onSoundChange(setSoundState), []);
  const [full, setFull] = useState(isFullscreen());
  useEffect(() => onFullscreenChange(setFull), []);
  return (
    <>
      <header className="top">
        <a className="brand" href="#/" onClick={() => play('tap')} aria-label="TIMEFOLD — The World That Changes, back to the lobby" data-testid="brand">
          <img className="brand-logo" src="ui/timefold-emblem.webp" alt="TIMEFOLD" width={480} height={480} />
          <span className="brand-sub">The World That Changes</span>
        </a>
        {fullscreenSupported() && (
          <button
            type="button"
            className="sound-toggle fs-toggle"
            data-testid="fullscreen-toggle"
            aria-pressed={full}
            aria-label={full ? 'Leave full screen' : 'Full screen'}
            title={full ? 'Leave full screen' : 'Full screen'}
            onClick={() => { play('tap'); void toggleFullscreen(); }}
          >
            {full ? <ShrinkIcon /> : <ExpandIcon />}
          </button>
        )}
        <button
          type="button"
          className="sound-toggle"
          data-testid="sound-toggle"
          aria-pressed={sound}
          aria-label={sound ? 'Sound on — turn off' : 'Sound off — turn on'}
          onClick={() => { setSound(!sound); if (!sound) setTimeout(() => play('tap'), 0); }}
        >
          {sound ? <SoundOnIcon /> : <SoundOffIcon />}
        </button>
      </header>
      <nav id="side-nav" className="side-nav frame" aria-label="Main">
        {ITEMS.map(({ page, label, Icon }) => (
          <button
            key={page}
            type="button"
            className={`nav-item${route.page === page ? ' active' : ''}`}
            aria-current={route.page === page ? 'page' : undefined}
            aria-label={label}
            data-nav={page}
            title={label}
            onClick={() => { play('tap'); navigate({ page } as Route); }}
          >
            <Icon className="nav-icon" />
          </button>
        ))}
      </nav>
    </>
  );
}
