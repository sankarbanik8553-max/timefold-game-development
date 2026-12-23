import type { NavPage, Route } from '../../utils/router';
import { navigate } from '../../utils/router';
import { play } from '../../services/audio/sfx';
import { ArtIcon, type ArtName } from './icons';
import { SystemButtons } from './SystemButtons';

// Exactly three sections, Settings on top. The lobby has its own menu, so this rail is on every other page.
const ITEMS: { page: NavPage; label: string; icon: ArtName }[] = [
  { page: 'settings', label: 'Settings', icon: 'settings' },
  { page: 'chapters', label: 'Chapters', icon: 'chapters' },
  { page: 'characters', label: 'Characters', icon: 'party' },
];

/** Thin icon rail on the left (names show as tooltips and to screen readers) and the brand/sound header. */
export function NavBar({ route }: { route: Route }) {
  return (
    <>
      <header className="top">
        <a className="brand" href="#/" onClick={() => play('tap')} aria-label="TIMEFOLD — The World That Changes, back to the lobby" data-testid="brand">
          <img className="brand-logo" src="ui/timefold-emblem.webp" alt="TIMEFOLD" width={480} height={480} />
          <span className="brand-sub">The World That Changes</span>
        </a>
        <SystemButtons />
      </header>
      <nav id="side-nav" className="side-nav frame" aria-label="Main">
        {ITEMS.map(({ page, label, icon }) => (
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
            <ArtIcon name={icon} size={30} />
          </button>
        ))}
      </nav>
    </>
  );
}
