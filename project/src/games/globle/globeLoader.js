import { flatRenderer } from './flatgl';
import { buildGrid } from './mapgrid';

// Loads three.js and shapes the planet ahead of time, so the globe is ready when its game starts.
let loading = null;

export function loadGlobe() {
  loading ??= import('./globe')
    .then((m) => {
      m.prepare();
      return m;
    })
    .catch((err) => {
      loading = null;
      throw err;
    });
  return loading;
}

/**
 * Works out all three maps while the player is still on the title screen: the globe, the flat one, and the one that
 * shows the answer. One at a time, in quiet moments, so that nothing stutters now or during the game. Returns a way to call it off.
 */
export function prepareMaps(after = 1200) {
  const jobs = [flatRenderer, buildGrid, loadGlobe];
  let timer;
  const next = () => {
    const job = jobs.shift();
    if (!job) return;
    const work = () => {
      Promise.resolve(job()).catch(() => {});
      timer = setTimeout(next, 250);
    };
    if (window.requestIdleCallback) window.requestIdleCallback(work, { timeout: 1000 });
    else work();
  };
  timer = setTimeout(next, after);
  return () => clearTimeout(timer);
}

// The globe is the default. Only the settings window changes that. The key is a new one on purpose:
// 'chrono-flat-map' was also written by the map button in the game, often without meaning to.
const KEY = 'chrono-globle-flat';
export const prefersFlat = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
export const setPrefersFlat = (on) => {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // Storage is blocked: the choice lasts until the page closes.
  }
};
