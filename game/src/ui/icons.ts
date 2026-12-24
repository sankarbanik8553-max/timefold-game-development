/**
 * Inline SVG icon set. Replaces Unicode glyphs (⟲ ⛶ ✦ 🔒 👥 ❚❚ ▲), which many
 * Android fonts don't contain and render as empty boxes. All icons draw with
 * `currentColor`, so CSS `color` controls them.
 */
const svg = (body: string, vb = '0 0 24 24') =>
  `<svg class="ico" viewBox="${vb}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
  /** Time Core / Time Shift: circular arrow around a clock hand. */
  timeShift: svg('<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/><path d="M12 8v4l2.5 1.5"/>'),
  /** Ability (Echo Sight): four-point spark. */
  ability: svg('<path d="M12 2.5l2.2 7.3 7.3 2.2-7.3 2.2L12 21.5l-2.2-7.3L2.5 12l7.3-2.2z" fill="currentColor" stroke-width="1.2"/>'),
  /** Jump: up chevron. */
  jump: svg('<path d="M5 15l7-7 7 7" stroke-width="3"/>'),
  /** Characters: two busts. */
  characters: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.2c2.6.2 4.5 2.3 4.5 5.3"/>'),
  /** Pause: two bars. */
  pause: svg('<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>'),
  /** Lock (locked character). */
  lock: svg('<rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" stroke="none"/><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke-width="2.4"/>'),
  /** Fullscreen: four corners. */
  fullscreen: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  /** Interact: hand pointer. */
  /** Basic attack: a blade with an energy arc (line icon; no painted version yet). */
  attack: svg('<path d="M5 19L16.5 7.5" stroke-width="2.6"/><path d="M14.5 5.5l4-1-1 4" stroke-width="2"/><path d="M4 15.5a9 9 0 0 0 4.5 4.5" stroke-width="1.6"/><path d="M7.5 16.5l-2 2"/>'),
  /** Combat skill: a spark with a wave going out from it. */
  skill: svg('<path d="M12 7.5l1.3 3.2 3.2 1.3-3.2 1.3L12 16.5l-1.3-3.2L7.5 12l3.2-1.3z" fill="currentColor" stroke-width="1"/><path d="M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>'),
  /** Guard: a shield. */
  guard: svg('<path d="M12 3l7.5 2.6v5.6c0 4.6-3 7.9-7.5 9.8-4.5-1.9-7.5-5.2-7.5-9.8V5.6z" stroke-width="2.2"/><path d="M12 7v9.5" stroke-width="1.6"/>'),
  interact: svg('<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11M12 10V8.5a1.5 1.5 0 0 1 3 0V11M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7l-2.2-3.5a1.5 1.5 0 0 1 2.4-1.8L9 15"/>'),
};

export type IconName = keyof typeof ICONS;

/**
 * Painted icons (public/ui/icons/*.png, ElevenLabs image generation — see
 * ASSET_MANIFEST.md). Each painting is drawn over its SVG above, which stays in
 * the DOM as the fallback: if the PNG fails to load it is removed and the line
 * icon shows again (CSS hides the SVG only while a painting is present).
 */
export type PaintedIcon =
  | 'time-shift' | 'echo-sight' | 'nature' | 'temporal' | 'technology'
  | 'interact' | 'jump' | 'characters' | 'lock'
  | 'memory' | 'relic' | 'log' | 'shard' | 'ruby' | 'secret' | 'objective';

const FALLBACK: Record<PaintedIcon, string> = {
  'time-shift': ICONS.timeShift, 'echo-sight': ICONS.ability, nature: ICONS.ability, temporal: ICONS.ability,
  technology: ICONS.ability, interact: ICONS.interact, jump: ICONS.jump, characters: ICONS.characters,
  lock: ICONS.lock, memory: ICONS.ability, relic: ICONS.ability, log: ICONS.ability, shard: ICONS.ability, ruby: ICONS.ability,
  secret: ICONS.ability, objective: ICONS.ability,
};

export const paintedIconUrl = (name: PaintedIcon): string => new URL(`ui/icons/${name}.png`, document.baseURI).href;

export function paintedIcon(name: PaintedIcon, cls = ''): string {
  return `<span class="pico ${cls}" data-icon="${name}"><img class="pico-img" src="${paintedIconUrl(name)}" alt="" draggable="false" decoding="async" onerror="this.remove()">${FALLBACK[name]}</span>`;
}

/** Point an existing painted icon at another picture (e.g. the ability button when the character changes). */
export function setPaintedIcon(host: Element | null, name: PaintedIcon): void {
  const span = host?.querySelector<HTMLElement>('.pico');
  if (!span || span.dataset.icon === name) return;
  span.outerHTML = paintedIcon(name, span.className.replace('pico', '').trim());
}

/** Painted icon per ability id (config/characters.ts). */
export const ABILITY_ICON: Record<string, PaintedIcon> = {
  timeShift: 'time-shift', echoSight: 'echo-sight', natureManipulation: 'nature',
  temporalControl: 'temporal', techManipulation: 'technology',
};
