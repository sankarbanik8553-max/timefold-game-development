/**
 * Byte-level preloading for the loading screen.
 *
 * Files are fetched while the loading screen is up, with real progress from
 * the response stream, and parked here until the system that owns them (the
 * GLTF loader, the backdrop, the audio decoder) takes them. Taking removes the
 * entry, so nothing stays in memory twice. A system that finds nothing parked
 * simply fetches the file itself, as it always did.
 */

/** Give up on a file when no bytes have arrived for this long (slow networks still finish). */
export const STALL_TIMEOUT_MS = 20_000;

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Fetch a file, reporting `received` and `total` bytes as they arrive.
 * `total` is the Content-Length when the server sends one, otherwise `expected`.
 * Rejects on HTTP errors and when the download stalls.
 */
export async function fetchWithProgress(
  url: string,
  onProgress: (received: number, total: number) => void,
  expected = 0,
  stallMs = STALL_TIMEOUT_MS,
  fetchFn: FetchFn = (u, i) => fetch(u, i),
): Promise<ArrayBuffer> {
  const ctrl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => ctrl.abort(new Error(`stalled for ${stallMs / 1000}s`)), stallMs);
  };
  arm();
  try {
    const res = await fetchFn(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const header = Number(res.headers.get('content-length'));
    // a compressed response's Content-Length is the wire size, not the body size: trust it only if it is plausible
    const total = header > 0 && (!expected || header >= expected * 0.5) ? header : expected;
    if (!res.body) {
      const buf = await res.arrayBuffer();
      onProgress(buf.byteLength, buf.byteLength);
      return buf;
    }
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      arm();
      onProgress(received, Math.max(total, received));
    }
    const out = new Uint8Array(received);
    let o = 0;
    for (const c of chunks) {
      out.set(c, o);
      o += c.byteLength;
    }
    onProgress(received, received);
    return out.buffer;
  } finally {
    clearTimeout(timer);
  }
}

const parked = new Map<string, Promise<ArrayBuffer | null>>();

/** Start (once) preloading `url`, parked under `key` (resolves null on failure). */
export function preload(
  key: string,
  url: string,
  onProgress: (received: number, total: number) => void,
  expected = 0,
): Promise<ArrayBuffer | null> {
  const existing = parked.get(key);
  if (existing) return existing;
  const p = fetchWithProgress(url, onProgress, expected).catch((err: unknown) => {
    console.warn(`[load] ${key} could not be preloaded; it will be fetched again or replaced by its fallback`, err);
    return null;
  });
  parked.set(key, p);
  return p;
}

/** Hand a parked file to its owner (and forget it). Undefined when it was never preloaded. */
export function takePreloaded(key: string): Promise<ArrayBuffer | null> | undefined {
  const p = parked.get(key);
  parked.delete(key);
  return p;
}

/** Test helper. */
export function clearPreloaded(): void {
  parked.clear();
}
