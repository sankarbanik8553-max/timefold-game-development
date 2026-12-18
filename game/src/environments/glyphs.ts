import * as THREE from 'three';
import type { GlyphKind } from '../levels/LevelData';

/**
 * Chronari glyph textures, drawn procedurally on a canvas (original artwork for
 * this project). White on transparent so materials can tint them.
 * Returns null where no DOM canvas exists (headless tests).
 */
const cache = new Map<string, THREE.Texture | null>();

function canvas(size: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function drawGlyph(g: CanvasRenderingContext2D, kind: GlyphKind, cx: number, cy: number, r: number): void {
  g.lineWidth = r * 0.16;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  if (kind === 'sun') {
    g.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.moveTo(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62);
      g.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95);
    }
    g.stroke();
  } else if (kind === 'moon') {
    g.arc(cx, cy, r * 0.8, Math.PI * 0.3, Math.PI * 1.7);
    g.quadraticCurveTo(cx - r * 0.05, cy, cx + r * 0.8 * Math.cos(Math.PI * 0.3), cy + r * 0.8 * Math.sin(Math.PI * 0.3));
    g.stroke();
  } else {
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const rr = i % 2 === 0 ? r * 0.92 : r * 0.4;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
}

/** A glyph inside a carved ring — used on stones and the shrine door. */
export function glyphTexture(kind: GlyphKind): THREE.Texture | null {
  const key = `glyph-${kind}`;
  if (cache.has(key)) return cache.get(key)!;
  const c = canvas(128);
  let tex: THREE.Texture | null = null;
  if (c) {
    const g = c.getContext('2d')!;
    g.strokeStyle = '#fff';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(64, 64, 58, 0, Math.PI * 2);
    g.stroke();
    drawGlyph(g, kind, 64, 64, 40);
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  cache.set(key, tex);
  return tex;
}

/** Echo Sight clue: glyph above `marks` dots ("this one is touched N-th"). */
export function echoSymbolTexture(kind: GlyphKind, marks: number): THREE.Texture | null {
  const key = `echo-${kind}-${marks}`;
  if (cache.has(key)) return cache.get(key)!;
  const c = canvas(128);
  let tex: THREE.Texture | null = null;
  if (c) {
    const g = c.getContext('2d')!;
    g.shadowColor = '#fff';
    g.shadowBlur = 8;
    g.strokeStyle = '#fff';
    g.fillStyle = '#fff';
    drawGlyph(g, kind, 64, 50, 34);
    const gap = 22;
    const x0 = 64 - ((marks - 1) * gap) / 2;
    for (let i = 0; i < marks; i++) {
      g.beginPath();
      g.arc(x0 + i * gap, 108, 7, 0, Math.PI * 2);
      g.fill();
    }
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  cache.set(key, tex);
  return tex;
}

/**
 * The Chronari mural: a robed figure raising a spiral Time Core toward an eye
 * of light, framed by the three glyphs. Line-art carving (white on transparent).
 */
export function muralTexture(): THREE.Texture | null {
  const key = 'mural';
  if (cache.has(key)) return cache.get(key)!;
  const c = canvas(256);
  let tex: THREE.Texture | null = null;
  if (c) {
    const g = c.getContext('2d')!;
    g.strokeStyle = '#fff';
    g.fillStyle = '#fff';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.strokeRect(10, 10, 236, 236);
    // eye of light
    g.beginPath();
    g.ellipse(128, 62, 46, 20, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(128, 62, 9, 0, Math.PI * 2);
    g.fill();
    // robed figure
    g.beginPath();
    g.arc(128, 128, 13, 0, Math.PI * 2);
    g.moveTo(128, 141);
    g.lineTo(100, 222);
    g.lineTo(156, 222);
    g.closePath();
    g.stroke();
    // arms raised holding the core
    g.beginPath();
    g.moveTo(118, 156);
    g.lineTo(104, 108);
    g.moveTo(138, 156);
    g.lineTo(152, 108);
    g.stroke();
    // spiral core between the hands
    g.beginPath();
    for (let i = 0; i < 60; i++) {
      const a = i * 0.32;
      const r = 2 + i * 0.28;
      const x = 128 + Math.cos(a) * r;
      const y = 100 + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    // the three glyphs along the base
    g.lineWidth = 4;
    drawGlyph(g, 'sun', 46, 200, 20);
    drawGlyph(g, 'moon', 210, 200, 20);
    drawGlyph(g, 'star', 46, 140, 18);
    drawGlyph(g, 'star', 210, 140, 18);
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  cache.set(key, tex);
  return tex;
}
