/**
 * Big monitors: the pages were designed for a 1440×810 window. On anything larger the whole
 * interface grows with the window (CSS `zoom: var(--z)`), so buttons and text do not shrink
 * to specks on a 1440p or 4K screen. Phones, tablets and laptops keep size 1.
 */
export function pageScale(w: number, h: number): number {
  return Math.min(3, Math.max(1, Math.round(Math.min(w / 1440, h / 810) * 100) / 100));
}

/** The scale in use now (1 on small screens). */
export const currentScale = (): number => Number(document.documentElement.style.getPropertyValue('--z')) || 1;

export function bindPageScale(): void {
  const apply = () => document.documentElement.style.setProperty('--z', String(pageScale(innerWidth, innerHeight)));
  apply();
  addEventListener('resize', apply);
}
