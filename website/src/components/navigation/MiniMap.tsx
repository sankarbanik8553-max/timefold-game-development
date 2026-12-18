import { useEffect, useRef } from 'react';
import type { Route } from '../../utils/router';
import { navigate, toHash } from '../../utils/router';
import { play } from '../../services/audio/sfx';
import { CloseIcon, MapIcon } from './icons';

/**
 * The world map lives in a corner, like a game mini-map: a small live thumbnail on every screen that opens
 * the full map. On the map itself the corner button closes it and returns to the screen you came from.
 */
export function MiniMap({ route }: { route: Route }) {
  const lastRef = useRef<string>('#/');
  useEffect(() => { if (route.page !== 'map') lastRef.current = toHash(route); }, [route]);

  if (route.page === 'map') {
    return (
      <button
        type="button" className="minimap-close" data-testid="minimap-close" aria-label="Close the world map"
        onClick={() => { play('tap'); location.hash = lastRef.current; }}
      >
        <CloseIcon /> <span>Close map</span>
      </button>
    );
  }
  return (
    <button
      type="button" className="minimap" data-testid="minimap" aria-label="Open the world map"
      onClick={() => { play('zoom'); navigate({ page: 'map' }); }}
    >
      <img src="map/world-map.jpg" alt="" width={168} height={112} loading="lazy" />
      <span className="minimap-label"><MapIcon /> World Map</span>
    </button>
  );
}
