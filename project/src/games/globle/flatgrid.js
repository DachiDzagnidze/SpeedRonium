// The big flat map of FlatMap.jsx: its projection and its colours. Also draws it, slowly, where flatgl.js cannot.
// A cylinder rolled out flat (Miller), so the world goes on for ever to the left and to the right.
import { geoProjection } from 'd3-geo';
import { IDS, neighbours, paintOwners } from './atlas';
import { makeCanvas } from '../../utils/draw';
import { tint } from './mapgrid';

const OVER = 2; // each map pixel is decided by a 2x2 block of samples
const [NORTH, SOUTH] = [79, -57]; // nothing to guess beyond these
const MIDDLE = 11; // the seam then runs through the Bering Strait, so Russia stays in one piece
const TURN = Math.PI * 2;

const rise = (phi) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * phi));
const riseAt = (lat) => rise((lat * Math.PI) / 180);
export const ASPECT = TURN / (riseAt(NORTH) - riseAt(SOUTH));

/** The projection, with `lng` in the middle. From its left edge to the right it is 2 pi wide, before scaling. */
export const cylinder = (lng = MIDDLE) => geoProjection((x, y) => [x, rise(y)]).rotate([-lng, 0]).scale(1).translate([0, 0]);

// Lines on the sea every 30 degrees, for a world that is 1 wide: `left` is where the first one falls
const LINES = { top: riseAt(NORTH) / TURN, left: MIDDLE / 360 - 0.5, rows: [60, 30, 0, -30].map((lat) => (riseAt(NORTH) - riseAt(lat)) / TURN) };

/** The world in w pixels: its height, and at([lng, lat]) as a pixel. */
export function worldFor(w) {
  const k = w / TURN;
  return { w, lines: LINES, h: Math.round(w / ASPECT), at: ([lng, lat]) => [((((lng - MIDDLE) / 360 + 0.5) % 1) + 1) % 1 * w, (riseAt(NORTH) - riseAt(lat)) * k] };
}

/** Which country owns each of the w*h pixels of a view: the world pixel { x, y } in the middle, enlarged `zoom` times. */
export function gridFor(world, view, w, h) {
  const k = view.zoom;
  const lng = MIDDLE + (view.x / world.w - 0.5) * 360;
  const scale = (world.w / TURN) * k;
  const ty = (riseAt(NORTH) * (world.w / TURN) - view.y) * k + h / 2;
  const big = cylinder(lng).scale(scale * OVER).translate([(w / 2) * OVER, ty * OVER]);
  const fine = paintOwners(big, w * OVER, h * OVER);
  const owner = new Uint16Array(w * h);
  const size = new Map();
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      // The country that has at least two of the four samples
      const j = (y * w * OVER + x) * OVER;
      const [a, b, c, d] = [fine[j], fine[j + 1], fine[j + w * OVER], fine[j + w * OVER + 1]];
      const n = a && (a === b || a === c || a === d) ? a : b && (b === c || b === d) ? b : c && c === d ? c : 0;
      owner[i] = n;
      if (n) size.set(IDS[n - 1], (size.get(IDS[n - 1]) || 0) + 1);
    }
  }

  // How far each bit of sea is from land: 2 per step, 3 per diagonal one. Swept once down and once up.
  const far = new Uint8Array(w * h);
  for (let i = 0; i < far.length; i++) far[i] = owner[i] ? 0 : 60;
  const reach = (i, j, step) => { if (far[j] + step < far[i]) far[i] = far[j] + step; };
  for (let y = 1; y < h; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (!far[i]) continue;
    reach(i, i - 1, 2); reach(i, i - w, 2); reach(i, i - w - 1, 3); reach(i, i - w + 1, 3);
  }
  for (let y = h - 2; y >= 0; y--) for (let x = w - 2; x > 0; x--) {
    const i = y * w + x;
    if (!far[i]) continue;
    reach(i, i + 1, 2); reach(i, i + w, 2); reach(i, i + w + 1, 3); reach(i, i + w - 1, 3);
  }

  // Lines on the sea, every 30 degrees
  const columns = new Uint8Array(w);
  const rows = new Uint8Array(h);
  for (let l = -540; l <= 540; l += 30) {
    const x = Math.floor(((l - lng) / 360) * TURN * scale + w / 2);
    if (x >= 0 && x < w) columns[x] = 1;
  }
  for (let l = -30; l <= 60; l += 30) {
    const y = Math.floor(ty - riseAt(l) * scale);
    if (y >= 0 && y < h) rows[y] = 1;
  }
  return { owner, size, far, columns, rows, view, w, h };
}

const rgba = (c) => ((255 << 24) | (parseInt(c.slice(5, 7), 16) << 16) | (parseInt(c.slice(3, 5), 16) << 8) | parseInt(c.slice(1, 3), 16)) >>> 0;
/** Deep sea, lines on it, shallow water, water at the shore, shadow of the land, outline of a guess */
export const WATER = ['#24529c', '#2b5caa', '#2e67b4', '#4486cc', '#1b3f7d', '#0e1730'];
const [DEEP, LINE, SHELF, SHORE, SHADE, INK] = WATER.map(rgba);

// Quiet greens, so that the colours of the guesses are what you see. Neighbours never share one.
const GREENS = ['#4f9b7c', '#62ad84', '#3f8a78', '#78bb8d', '#358075', '#8cc79a'];
const ICE = '#c3dbe6';
const ICY = new Set(['304', '010']); // Greenland, Antarctica

let quiet = null;
function landTones() {
  if (quiet) return quiet;
  const pick = [];
  neighbours().forEach((near, i) => {
    const taken = new Set(near.map((n) => pick[n]));
    // Start somewhere else each time, or the first green would be everywhere.
    pick[i] = GREENS.map((_, k) => (k + i) % GREENS.length).find((k) => !taken.has(k)) ?? 0;
  });
  const tones = (c) => ({ plain: rgba(c), edge: rgba(tint(c, '#14384a', 0.45)), coast: rgba(tint(c, '#ffffff', 0.28)), lit: rgba(tint(c, '#ffffff', 0.42)), cliff: rgba(tint(c, '#14304a', 0.68)), hot: 0 });
  const colours = IDS.map((id, i) => (ICY.has(id) ? ICE : GREENS[pick[i]]));
  quiet = { day: colours.map(tones), dusk: colours.map((c) => tones(tint(c, '#1b3f7d', 0.62))) };
  return quiet;
}

/** The colours a country comes in, see `paints`. */
export const PAINTS = ['plain', 'edge', 'coast', 'lit', 'cliff', 'hot'];

/** The colours of every country, in the order of IDS. `heat` maps the ids of guesses to colours, `dusk` dims everything else. */
export function paints(heat, dusk) {
  const land = landTones()[dusk ? 'dusk' : 'day'];
  return IDS.map((id, i) => {
    const color = heat.get(id);
    if (!color) return land[i];
    return { plain: rgba(color), edge: INK, coast: rgba(tint(color, '#ffffff', 0.4)), lit: rgba(tint(color, '#ffffff', 0.25)), cliff: INK, hot: 0xffffffff };
  });
}

/** Paints a grid. `lit` is the country under the pointer; for the rest see `paints`. */
export function paintGrid({ owner, far, columns, rows, w, h }, heat, lit, dusk) {
  const [c, g] = makeCanvas(w, h);
  const image = g.createImageData(w, h);
  const out = new Uint32Array(image.data.buffer);
  const tones = paints(heat, dusk);
  const hot = (n) => n && tones[n - 1].hot;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      const n = owner[i];
      const up = y ? owner[i - w] : n;
      const left = x ? owner[i - 1] : n;
      const right = x + 1 < w ? owner[i + 1] : n;
      const down = y + 1 < h ? owner[i + w] : n;
      if (!n) {
        const over = y > 1 ? owner[i - w * 2] : 0;
        if (hot(left) || hot(right) || hot(down)) out[i] = INK;
        else if (up) out[i] = tones[up - 1].cliff; // the land stands a little above the water
        else if (over) out[i] = hot(over) ? INK : SHADE;
        else out[i] = far[i] <= 4 ? SHORE : far[i] <= 11 ? SHELF : columns[x] || rows[y] ? LINE : DEEP;
        continue;
      }
      const tone = tones[n - 1];
      if (right !== n || down !== n) out[i] = hot(n) || hot(right) || hot(down) ? INK : right && down ? tone.edge : IDS[n - 1] === lit ? tone.lit : tone.plain;
      else if (IDS[n - 1] === lit) out[i] = tone.lit;
      else out[i] = up !== n ? tone.coast : tone.plain;
    }
  }
  g.putImageData(image, 0, 0);
  return c;
}
