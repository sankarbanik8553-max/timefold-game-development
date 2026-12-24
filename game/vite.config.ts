import { defineConfig } from 'vite';
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Byte sizes of the public files the loading screen preloads (models, backdrop
 * paintings, audio), so its progress bar knows the real total before the first
 * response arrives. Read from disk at build time.
 */
function publicAssetSizes(): Record<string, number> {
  const root = join(import.meta.dirname, 'public');
  const out: Record<string, number> = {};
  const walk = (dir: string) => {
    let entries: string[] = [];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const name of entries) {
      const full = join(dir, name);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if (/\.(glb|jpg|jpeg|webp|png|mp3|ogg)$/i.test(name)) out[relative(root, full).split('\\').join('/')] = st.size;
    }
  };
  for (const d of ['models/characters', 'environments', 'scenery', 'audio']) walk(join(root, d));
  return out;
}

// base: './' keeps every asset path relative, which itch.io (served from a
// sub-folder) and Capacitor (served from file-like origin) both require.
export default defineConfig({
  base: './',
  define: {
    __ASSET_SIZES__: JSON.stringify(publicAssetSizes()),
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 3000,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
