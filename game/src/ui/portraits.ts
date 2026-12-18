import type { CharacterId } from '../config/characters';

/**
 * Painted character portraits as layered SVG (gradient-shaded skin, hair and
 * cloth). Matches the reference sheet's looks:
 *  Aaron  — dark spiky hair, red scarf, teal jacket, bag strap, cyan Time Core
 *  Aerin  — long brown hair, leaf crown, green cloak with gold clasp
 *  Kael   — silver hair, dark hood/coat, purple crystal
 *  Nyra   — brown hair, goggles on forehead, headphones, yellow jacket
 * Pure vector: renders identically on every device (no GPU read-back, no font glyphs).
 */

interface Look {
  bg: [string, string];
  skin: [string, string];
  iris: string;
  hairBack: string; // path
  hairFront: string; // path
  hair: [string, string];
  cloth: [string, string];
  extrasBehind?: (u: (n: string) => string) => string;
  extrasFront: (u: (n: string) => string) => string;
  brow: string;
  blush?: number;
}

const FACE = 'M35,42 C35,27 65,27 65,42 C65,56 58,66.5 50,67.5 C42,66.5 35,56 35,42Z';
const SHOULDERS = 'M6,100 C8,82 28,73 50,73 C72,73 92,82 94,100Z';

const LOOKS: Record<CharacterId, Look> = {
  aaron: {
    bg: ['#2fb3b8', '#0a2a3c'],
    skin: ['#f2c4a0', '#c98a66'],
    iris: '#6b3f1f',
    hair: ['#3a3d4c', '#0e0f15'],
    hairBack: 'M30,48 C25,24 40,13 52,14 C67,14 77,27 70,50 Z',
    hairFront: 'M32,42 L34,25 L39,31 L41,17 L47,28 L52,13 L56,27 L62,17 L63,30 L70,24 L68,36 L72,38 L67,44 C61,34 44,32 35,41 Z',
    cloth: ['#2a98a0', '#0f4a50'],
    brow: '#16171d',
    extrasFront: (u) => `
      <path d="M26,84 L74,100 L64,100 L24,88Z" fill="#6b4a2b"/>
      <path d="M33,71 C38,63 62,63 67,71 C65,80 35,80 33,71Z" fill="url(#${u('scarf')})"/>
      <path d="M57,75 L70,92 L62,95 L53,78Z" fill="url(#${u('scarf')})"/>
      <path d="M38,70 C44,74 56,74 62,70" stroke="#8e1219" stroke-width="1.2" fill="none" opacity="0.7"/>
      <circle cx="17" cy="93" r="7" fill="#22d3ee" opacity="0.35"/>
      <circle cx="17" cy="93" r="4.2" fill="#9ff3ff" stroke="#3a4450" stroke-width="1.6"/>`,
  },
  aerin: {
    bg: ['#6fd06a', '#0d3018'],
    skin: ['#f8d3b2', '#d29a74'],
    iris: '#3f8f4a',
    hair: ['#a86b3a', '#4f2c14'],
    hairBack: 'M28,48 C24,22 42,14 52,15 C66,15 78,26 74,52 C77,70 73,86 70,96 L30,96 C27,82 25,66 28,48Z',
    hairFront: 'M33,46 C33,28 48,21 60,23 C69,25 69,36 67,46 C62,34 50,30 41,37 C38,41 36,44 33,46Z',
    cloth: ['#3f9a4a', '#173f20'],
    brow: '#5a3418',
    blush: 0.3,
    extrasFront: (u) => `
      <path d="M14,100 C18,82 32,74 42,73 L50,86 L58,73 C68,74 82,82 86,100Z" fill="url(#${u('cloth')})"/>
      <path d="M42,73 L50,86 L58,73" stroke="#1f5a2a" stroke-width="1.5" fill="none"/>
      <circle cx="50" cy="86" r="3.6" fill="#e2b33a" stroke="#8a6a1a" stroke-width="1"/>
      ${[[36, 29, -40], [42, 22, -20], [50, 19.5, 0], [58, 22, 20], [64, 29, 40]]
        .map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse rx="3.4" ry="6" fill="#5ec45a"/><path d="M0,-5 V5" stroke="#2f7a2a" stroke-width="0.8"/></g>`)
        .join('')}`,
  },
  kael: {
    bg: ['#9a6bff', '#170c33'],
    skin: ['#f0d2c0', '#c09888'],
    iris: '#7a6ad0',
    hair: ['#eef2fa', '#9aa4c0'],
    hairBack: 'M31,46 C28,26 40,17 51,17 C64,17 73,27 69,46Z',
    hairFront: 'M32,44 C33,26 50,19 62,23 C70,27 70,36 69,45 L65,36 L61,43 L57,33 L53,42 L49,32 L44,43 L41,34 Z',
    cloth: ['#3a3456', '#141022'],
    brow: '#8d96b0',
    extrasBehind: () => `<path d="M20,64 C15,26 34,9 50,9 C67,9 85,26 80,64 L76,84 L24,84Z" fill="#221f33"/>
      <path d="M27,62 C24,32 38,17 50,17 C63,17 77,32 73,62" stroke="#3b3560" stroke-width="2" fill="none"/>`,
    extrasFront: () => `
      <path d="M30,74 L50,90 L70,74 L66,100 L34,100Z" fill="#1a1628"/>
      <path d="M50,80 L54.5,87 L50,95 L45.5,87Z" fill="#c38bff"/>
      <path d="M50,80 L54.5,87 L50,87Z" fill="#f0dcff" opacity="0.8"/>
      <circle cx="50" cy="87" r="9" fill="#b06bff" opacity="0.25"/>`,
  },
  nyra: {
    bg: ['#ffc94a', '#3a2206'],
    skin: ['#eab089', '#b9764f'],
    iris: '#7a5a2a',
    hair: ['#8a5530', '#3d200e'],
    hairBack: 'M29,50 C24,24 41,14 52,15 C66,15 78,26 72,52 C74,62 72,72 68,78 L32,78 C28,70 27,60 29,50Z',
    hairFront: 'M33,45 C33,32 44,26 52,27 C62,27 68,33 67,45 L63,38 L58,44 L54,36 L49,43 L44,36 L39,44 Z',
    cloth: ['#f0b52a', '#8a5a0a'],
    brow: '#4a2a14',
    blush: 0.25,
    extrasFront: () => `
      <path d="M30,30 C38,25 62,25 70,30" stroke="#2b2f3a" stroke-width="4" fill="none"/>
      <circle cx="42" cy="29" r="6.6" fill="#ffb347" stroke="#c99a3a" stroke-width="2.4"/>
      <circle cx="58" cy="29" r="6.6" fill="#ffb347" stroke="#c99a3a" stroke-width="2.4"/>
      <path d="M38.5,26.5 L42,25" stroke="#fff3d0" stroke-width="1.4"/><path d="M54.5,26.5 L58,25" stroke="#fff3d0" stroke-width="1.4"/>
      <path d="M34,74 C36,82 64,82 66,74" stroke="#2b2f3a" stroke-width="3.5" fill="none"/>
      <ellipse cx="31" cy="73" rx="6" ry="7" fill="#2b2f3a"/><ellipse cx="31" cy="73" rx="3.4" ry="4.2" fill="#ff8a3d"/>
      <ellipse cx="69" cy="73" rx="6" ry="7" fill="#2b2f3a"/><ellipse cx="69" cy="73" rx="3.4" ry="4.2" fill="#ff8a3d"/>
      ${[[44, 55], [46, 57], [56, 55], [54, 57]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.6" fill="#8a4a2a" opacity="0.6"/>`).join('')}`,
  },
};

let counter = 0;

/** Returns a self-contained SVG portrait. Gradient ids are unique per call. */
export function portraitSVG(id: CharacterId): string {
  const L = LOOKS[id];
  const n = ++counter;
  const u = (name: string) => `p${n}-${id}-${name}`;
  const eye = (x: number) => `
    <ellipse cx="${x}" cy="48" rx="4.3" ry="2.8" fill="#fdfbf7"/>
    <circle cx="${x}" cy="48" r="2.4" fill="${L.iris}"/>
    <circle cx="${x}" cy="48" r="1.15" fill="#111"/>
    <circle cx="${x - 0.8}" cy="47.1" r="0.7" fill="#fff"/>
    <path d="M${x - 4.6},47.4 Q${x},44.2 ${x + 4.6},47.4" stroke="#2a1a14" stroke-width="1.1" fill="none"/>`;
  return `<svg class="portrait-svg" viewBox="0 0 100 100" role="img" aria-label="${id}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="${u('bg')}" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="${L.bg[0]}"/><stop offset="1" stop-color="${L.bg[1]}"/></radialGradient>
    <radialGradient id="${u('skin')}" cx="42%" cy="38%" r="70%"><stop offset="0" stop-color="${L.skin[0]}"/><stop offset="1" stop-color="${L.skin[1]}"/></radialGradient>
    <linearGradient id="${u('hair')}" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${L.hair[0]}"/><stop offset="1" stop-color="${L.hair[1]}"/></linearGradient>
    <linearGradient id="${u('cloth')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.cloth[0]}"/><stop offset="1" stop-color="${L.cloth[1]}"/></linearGradient>
    <linearGradient id="${u('scarf')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8343c"/><stop offset="1" stop-color="#8e1219"/></linearGradient>
  </defs>
  <rect width="100" height="100" fill="url(#${u('bg')})"/>
  <circle cx="50" cy="40" r="34" fill="#fff" opacity="0.08"/>
  ${L.extrasBehind ? L.extrasBehind(u) : ''}
  <path d="${L.hairBack}" fill="url(#${u('hair')})"/>
  <path d="${SHOULDERS}" fill="url(#${u('cloth')})"/>
  <path d="M44,58 L56,58 L57,74 C53,77 47,77 43,74Z" fill="${L.skin[1]}"/>
  <ellipse cx="34.5" cy="49" rx="3" ry="4.5" fill="${L.skin[1]}"/>
  <ellipse cx="65.5" cy="49" rx="3" ry="4.5" fill="${L.skin[1]}"/>
  <path d="${FACE}" fill="url(#${u('skin')})"/>
  <ellipse cx="50" cy="38" rx="14" ry="5" fill="#000" opacity="0.12"/>
  ${eye(43)}${eye(57)}
  <path d="M38.5,43.2 Q43,40.8 47,42.6" stroke="${L.brow}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  <path d="M53,42.6 Q57,40.8 61.5,43.2" stroke="${L.brow}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  <path d="M50,50.5 L48.6,55.2 Q50,56.2 51.6,55.2" stroke="${L.skin[1]}" stroke-width="1" fill="none"/>
  <path d="M46.2,59.6 Q50,62 53.8,59.6" stroke="#9a4a3a" stroke-width="1.3" fill="none" stroke-linecap="round"/>
  ${L.blush ? `<ellipse cx="40" cy="55" rx="3.6" ry="2" fill="#ff7a7a" opacity="${L.blush}"/><ellipse cx="60" cy="55" rx="3.6" ry="2" fill="#ff7a7a" opacity="${L.blush}"/>` : ''}
  <path d="${L.hairFront}" fill="url(#${u('hair')})"/>
  ${L.extrasFront(u)}
</svg>`;
}

/**
 * Painted portrait for the HUD and Character Select: a generated image from
 * public/ui/portraits (ElevenLabs, see ASSET_MANIFEST.md) layered over the SVG,
 * which stays underneath as the fallback while the image loads or if it fails.
 */
export function portraitHTML(id: CharacterId): string {
  const src = new URL(`ui/portraits/${id}.jpg`, document.baseURI).href;
  return `${portraitSVG(id)}<img class="portrait-img" src="${src}" alt="" draggable="false" decoding="async" onerror="this.remove()">`;
}
