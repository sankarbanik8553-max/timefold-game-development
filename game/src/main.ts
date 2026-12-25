import { bindAndroidBack, isNativeApp } from './platform/native';
import './ui/styles.css';
import { softenGlow } from './effects/softGlow';
import { Game, INIT_STEPS, sessionCharacterStyle, type InitStep } from './core/Game';
import { LoadProgress } from './core/LoadProgress';
import { preload } from './core/preload';
import { bootAssets, PREPARE_WEIGHT, STEP_WEIGHT, UNKNOWN_FILE_WEIGHT, type AssetGroup } from './core/bootAssets';
import { modelUrl } from './characters/SculptedModel';
import { LoadingScreen } from './ui/LoadingScreen';
import { WAYSTONE_TRIALS } from './levels/data/waystoneTrials';
import { CAMPAIGN_LEVELS, campaignLevel } from './levels/campaign';
import type { LevelDef } from './levels/LevelData';

softenGlow();

/** ?level=fold opens the movement and dimension test room (docs/PROTOTYPE_MOVEMENT.md): its own code, its own save. */
const TEST_ROOM = new URLSearchParams(location.search).get('level') === 'fold';
/** ?level=open opens the open test place (docs/OPEN_PLACE_DESIGN.md): free movement, its own code, its own save. */
const OPEN_PLACE = new URLSearchParams(location.search).get('level') === 'open';
/**
 * Levels rebuilt as open land (docs/OPEN_CHAPTER_1.md). `&side` is for the browser tests of the side-view engine that
 * Levels 5–13 still run on: nothing in the game links to it, and it goes when the last level is rebuilt.
 */
const REBUILT = !new URLSearchParams(location.search).has('side') && ((l) => ['1', '2', '3', '4'].includes(l) || !(['trials', 'fold', 'open'].includes(l) || campaignLevel(Number(l))))(new URLSearchParams(location.search).get('level') ?? '1');

/**
 * ?level=trials loads the character preview; ?level=1..6 a built campaign
 * level; anything else (or a level that is not built) loads Level 1, whose
 * main menu also continues a save from any level.
 */
function pickLevel(): LevelDef {
  const id = new URLSearchParams(location.search).get('level');
  if (id === 'trials') return WAYSTONE_TRIALS;
  const n = Number(id);
  return (Number.isInteger(n) && campaignLevel(n)) || CAMPAIGN_LEVELS[0];
}

(window as unknown as { __tfBooting: boolean }).__tfBooting = true;
const loading = document.getElementById('loading')!;
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const screenUi = new LoadingScreen(loading, isTouch);
let booted = false;

function showFatal(err: unknown): void {
  console.error(err);
  const msg = String((err as Error)?.message ?? err);
  screenUi.showError('TIMEFOLD could not start', `${msg} — check your connection and that WebGL is enabled, then reload.`);
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const GROUP_LABEL: Record<AssetGroup, string> = {
  environment: 'Loading the level environment',
  character: 'Loading Aaron',
  audio: 'Loading music and sound',
};

/**
 * 1. screen is already up (static markup)  2. essential setup  3. level environment
 * 4. player character  5. animations (inside the model file) and audio — all
 * measured — then the game starts and the screen fades to the menu or the
 * level that was asked for.
 */
async function boot(): Promise<void> {
  if (!hasWebGL()) {
    showFatal(new Error('WebGL is not available on this device or browser'));
    return;
  }
  const room = TEST_ROOM ? await import('./prototype/ProtoGame') : null;
  const open = OPEN_PLACE || REBUILT ? await import('./open/OpenGame') : null;
  const n = new URLSearchParams(location.search).get('level');
  const story = !REBUILT ? null : n === '2' ? (await import('./open/levels/forestGate')).FOREST_GATE_STORY : n === '3' ? (await import('./open/levels/thornwood')).THORNWOOD_STORY : n === '4' ? (await import('./open/levels/heartwood')).HEARTWOOD_STORY : (await import('./open/levels/wakingGrove')).WAKING_GROVE_STORY;
  const levelDef = story ? story.level : room ? (await import('./prototype/ProtoView')).ROOM_LEVEL : open ? (await import('./open/OpenView')).OPEN_LEVEL : pickLevel();
  const progress = new LoadProgress();
  const base = import.meta.env.BASE_URL;
  const style = sessionCharacterStyle();
  const assets = bootAssets(levelDef, style, __ASSET_SIZES__);

  // Register all work up front so the total never changes under the bar.
  for (const step of INIT_STEPS) progress.add(`step:${step}`, 'setup', STEP_WEIGHT);
  for (const a of assets) progress.add(a.key, a.group, a.size || UNKNOWN_FILE_WEIGHT);
  progress.add('prepare', 'prepare', PREPARE_WEIGHT);

  let stepLabel = 'Starting…';
  const render = () => {
    const group = progress.activeGroup;
    let label = stepLabel;
    if (group && group !== 'setup' && group !== 'prepare') {
      const c = progress.groupCounts(group);
      label = `${GROUP_LABEL[group as AssetGroup]} · ${c.finished}/${c.total}`;
    } else if (group === 'prepare') label = 'Preparing the scene…';
    screenUi.setProgress(progress.fraction, label);
  };
  progress.onChange(render);
  // read-only view for the loading-screen test (compares the bar with the real value)
  (window as unknown as { __timefoldLoad: unknown }).__timefoldLoad = {
    fraction: () => progress.fraction,
    failed: () => progress.failed.map((t) => t.id),
  };

  // Downloads run alongside setup, each with real byte progress.
  const downloads = assets.map((a) => {
    const url = a.group === 'character' ? modelUrl('aaron') : `${base}${a.path}`;
    return preload(a.key, url, (got, total) => progress.update(a.key, total ? got / total : 0), a.size).then((buf) => {
      if (buf) progress.complete(a.key);
      else progress.fail(a.key);
    });
  });

  const game = room ? new room.ProtoGame(document.getElementById('game')!) : open ? new open.OpenGame(document.getElementById('game')!, story) : new Game(document.getElementById('game')!, levelDef);
  let current: InitStep | null = null;
  await game.init((step, label) => {
    if (current) progress.complete(`step:${current}`);
    current = step;
    stepLabel = label;
    render();
  });
  if (current) progress.complete(`step:${current}`);

  await Promise.all(downloads);
  // the backdrop paintings and Aaron's model are decoded / parsed before the first frame
  await game.assetsReady();
  progress.complete('prepare');

  const failed = progress.failed.length;
  if (failed) screenUi.setNote(`${failed} optional file${failed > 1 ? 's' : ''} could not be loaded — the game uses its built-in fallback${failed > 1 ? 's' : ''}.`);
  screenUi.setProgress(1, 'Ready');

  game.onNavigate = (label) => screenUi.showLeaving(label);
  game.start();
  bindAndroidBack(() => game.handleBack());
  booted = true;
  // let the first frame draw under the screen, then reveal it
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  await screenUi.hide();
}

// Fullscreen toggle (itch.io + mobile browsers). Capacitor runs fullscreen natively.
const fsBtn = document.getElementById('fullscreen-btn')!;
if (!document.fullscreenEnabled || isNativeApp()) fsBtn.remove();
fsBtn.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape').catch(() => {});
    }
  } catch {
    /* fullscreen refused — harmless */
  }
});

window.addEventListener('error', (e) => {
  if (booted) return; // after start, errors are the game's own to handle
  showFatal(e.error ?? e.message);
});

boot().catch(showFatal);
