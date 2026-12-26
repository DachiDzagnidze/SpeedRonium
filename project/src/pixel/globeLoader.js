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

const KEY = 'chrono-flat-map';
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
