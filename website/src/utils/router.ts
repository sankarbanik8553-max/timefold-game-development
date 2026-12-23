import { useEffect, useState } from 'react';

/** Hash routes, so the site works from any static host (and the browser Back button works). */
export type Route =
  | { page: 'map'; region?: string; level?: number }
  | { page: 'characters'; id?: string }
  | { page: 'lobby' | 'chapters' | 'progress' | 'lore' | 'archives' | 'settings' | 'profile' | 'missions' };

export const NAV_PAGES = ['lobby', 'map', 'chapters', 'characters', 'progress', 'lore', 'archives', 'settings', 'profile', 'missions'] as const;
export type NavPage = (typeof NAV_PAGES)[number];

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [page, kind, id] = parts;
  // Home is the lobby (the Chrono Sanctum).
  if (!page) return { page: 'lobby' };
  if (page === 'map') {
    if (kind === 'region' && id) return { page: 'map', region: id };
    if (kind === 'level' && id && /^\d+$/.test(id)) return { page: 'map', level: Number(id) };
    return { page: 'map' };
  }
  if (page === 'characters') return kind ? { page: 'characters', id: kind } : { page: 'characters' };
  if ((NAV_PAGES as readonly string[]).includes(page)) return { page: page as Exclude<NavPage, 'map' | 'characters'> };
  return { page: 'lobby' };
}

export function toHash(r: Route): string {
  if (r.page === 'map') {
    if (r.level !== undefined) return `#/map/level/${r.level}`;
    if (r.region) return `#/map/region/${r.region}`;
    return '#/map';
  }
  if (r.page === 'characters' && r.id) return `#/characters/${r.id}`;
  if (r.page === 'lobby') return '#/';
  return `#/${r.page}`;
}

export function navigate(r: Route): void {
  const h = toHash(r);
  if (location.hash !== h) location.hash = h;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
