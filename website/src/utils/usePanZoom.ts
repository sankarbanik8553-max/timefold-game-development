import { currentScale } from '../services/display/scale';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Rect } from '../data/types';

export interface View { s: number; x: number; y: number; animate: boolean }

const MAX_SCALE = 3;
const DRAG_THRESHOLD = 6;

/**
 * Drag to pan, wheel / pinch / buttons to zoom, and animated focus on a rectangle.
 * Coordinates: content pixels (W × H) are drawn at `translate(x, y) scale(s)` inside the viewport.
 */
export function usePanZoom(W: number, H: number) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ s: 1, x: 0, y: 0, animate: false });
  const viewRef = useRef(view);
  viewRef.current = view;
  const size = useRef({ w: 1, h: 1 });
  const dragged = useRef(false);
  /** Asked for before the window had a size (arriving by a link straight to a region). */
  const early = useRef<Rect | null>(null);

  const limits = useCallback(() => {
    const { w, h } = size.current;
    const contain = Math.min(w / W, h / H);
    const cover = Math.max(w / W, h / H);
    // The whole map when it nearly fills the window; a tall narrow window starts closer in.
    return { min: contain, initial: cover / contain < 1.7 ? contain : Math.min(cover, contain * 2.2), max: Math.max(MAX_SCALE, cover * 1.5) };
  }, [W, H]);

  const clampView = useCallback((s: number, x: number, y: number, animate: boolean): View => {
    const { w, h } = size.current;
    const { min, max } = limits();
    s = Math.min(max, Math.max(min, s));
    const cw = W * s, ch = H * s;
    x = cw <= w ? (w - cw) / 2 : Math.min(0, Math.max(w - cw, x));
    y = ch <= h ? (h - ch) / 2 : Math.min(0, Math.max(h - ch, y));
    return { s, x, y, animate };
  }, [W, H, limits]);

  /** Centre on content point (cx, cy) at scale s. */
  const centreOn = useCallback((cx: number, cy: number, s: number, animate = true) => {
    const { w, h } = size.current;
    setView(clampView(s, w / 2 - cx * s, h / 2 - cy * s, animate));
  }, [clampView]);

  const reset = useCallback((animate = true) => {
    centreOn(W / 2, H / 2, limits().initial, animate);
  }, [W, H, centreOn, limits]);

  const focus = useCallback((r: Rect) => {
    const { w, h } = size.current;
    if (w <= 1) { early.current = r; return; }
    const s = Math.min(w / r.w, h / r.h) * 0.92;
    centreOn(r.x + r.w / 2, r.y + r.h / 2, Math.max(s, limits().initial), true);
  }, [centreOn, limits]);

  const zoomAt = useCallback((factor: number, px: number, py: number, animate = false) => {
    const v = viewRef.current;
    const { min, max } = limits();
    const s = Math.min(max, Math.max(min, v.s * factor));
    const cx = (px - v.x) / v.s, cy = (py - v.y) / v.s;
    setView(clampView(s, px - cx * s, py - cy * s, animate));
  }, [clampView, limits]);

  const zoomBy = useCallback((factor: number) => {
    zoomAt(factor, size.current.w / 2, size.current.h / 2, true);
  }, [zoomAt]);

  // Size tracking
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    let first = true;
    const ro = new ResizeObserver(() => {
      size.current = { w: el.clientWidth || 1, h: el.clientHeight || 1 };
      if (first) { first = false; reset(false); if (early.current) focus(early.current); }
      else { const v = viewRef.current; setView(clampView(v.s, v.x, v.y, false)); }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [reset, clampView, focus]);

  // Pointer drag + pinch, wheel zoom
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const pts = new Map<number, { x: number; y: number }>();
    let start: { x: number; y: number; vx: number; vy: number } | null = null;
    let pinch: { d: number; s: number; cx: number; cy: number } | null = null;
    // Screen pixels to the map's own pixels (the page is enlarged on big monitors).
    const local = (e: MouseEvent) => { const r = el.getBoundingClientRect(), z = currentScale(); return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z }; };

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pts.set(e.pointerId, local(e));
      const v = viewRef.current;
      if (pts.size === 1) { const p = local(e); start = { x: p.x, y: p.y, vx: v.x, vy: v.y }; dragged.current = false; }
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s: v.s, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
        dragged.current = true;
        el.setPointerCapture(e.pointerId);
      }
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      const p = local(e);
      pts.set(e.pointerId, p);
      if (pinch && pts.size >= 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        const v = viewRef.current;
        const target = pinch.s * (d / pinch.d);
        zoomAt(target / v.s, pinch.cx, pinch.cy);
        return;
      }
      if (!start) return;
      const dx = p.x - start.x, dy = p.y - start.y;
      if (!dragged.current && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      if (!dragged.current) { dragged.current = true; el.setPointerCapture(e.pointerId); el.classList.add('dragging'); }
      const v = viewRef.current;
      setView(clampView(v.s, start.vx + dx, start.vy + dy, false));
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size === 0) { start = null; el.classList.remove('dragging'); }
      else if (pts.size === 1) { const [p] = [...pts.values()]; const v = viewRef.current; start = { x: p.x, y: p.y, vx: v.x, vy: v.y }; }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = local(e);
      zoomAt(Math.exp(-e.deltaY * 0.0015), p.x, p.y);
    };
    // A drag must not also count as a tap on whatever is under the pointer.
    const click = (e: MouseEvent) => { if (dragged.current) { e.stopPropagation(); e.preventDefault(); dragged.current = false; } };

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('click', click, true);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('click', click, true);
    };
  }, [clampView, zoomAt]);

  return { viewportRef, view, focus, reset, zoomBy };
}
