// The landscape: mountains, woods, palms, dunes and cacti, each in its own part of the world.
// It only shows once the player zooms in, and gets denser the closer they come.
import { icy } from './planet';

const RAD = Math.PI / 180;

// Mountain ranges: [what stands there, half the width in degrees, points along the ridge]
const RANGES = [
  ['peak', 2, [[35.5, 74], [32, 78], [28.8, 83.5], [28, 90], [29, 96]]],
  ['peak', 1.6, [[36.5, 70], [39, 72.5], [41.5, 76], [42.8, 81], [43.6, 88]]],
  ['peak', 1.6, [[50, 86], [47, 91]]],
  ['peak', 0.8, [[44.4, 7], [46, 7.8], [46.8, 10.5], [47.1, 13]]],
  ['peak', 0.45, [[42.8, -0.8], [42.5, 1.8]]],
  ['ridge', 0.7, [[49.2, 20], [47.6, 24.8], [45.5, 25.3], [45.3, 22.5]]],
  ['peak', 0.6, [[43.5, 40.5], [42.9, 43], [42.5, 45.2], [41.5, 47.6]]],
  ['peak', 1.1, [[60, 7.5], [62, 9], [65, 14.5], [68.3, 18.5]]],
  ['ridge', 1, [[52, 58], [58, 59], [65, 61.5]]],
  ['ridge', 1.3, [[37, 45], [33, 49], [29.5, 53]]],
  ['ridge', 0.9, [[31, -7.5], [32.8, -4], [35, 1], [35.6, 6]]],
  ['ridge', 1.6, [[13.2, 38.4], [10, 38.5], [7, 38.5]]],
  ['ridge', 0.8, [[-31, 28], [-29, 29.2], [-26, 30.4]]],
  ['peak', 1.4, [[63.2, -151], [61.6, -143], [59.5, -136], [55, -129], [51, -117.5], [47.5, -113.5], [44, -110], [39.3, -106.3], [36, -105.6]]],
  ['peak', 0.7, [[48.5, -121.2], [44, -121.7], [40.5, -121.5], [37, -118.8]]],
  ['ridge', 0.9, [[43.8, -72], [40.8, -77.5], [37, -81], [35.4, -83.4]]],
  ['ridge', 1.1, [[29, -108], [25, -106], [21, -103.5], [17.6, -98]]],
  ['peak', 1.1, [[8, -72], [4.5, -74.5], [0, -78], [-6, -78], [-10, -76.5], [-14, -72], [-18, -69], [-25, -68.3], [-33, -70], [-39, -71.2], [-47, -73], [-51, -73]]],
  ['ridge', 0.8, [[-37, 147.5], [-33.5, 150], [-28.4, 152.2]]],
  ['peak', 0.6, [[-45, 168], [-43.4, 170.6], [-42, 172.8]]],
  ['peak', 0.6, [[35.4, 137.5], [36.7, 138]]],
  ['peak', 1, [[52.5, 157.8], [56, 160]]],
  ['peak', 1.8, [[68, 128], [64.5, 138], [62, 146], [66, 160]]],
  ['ridge', 0.8, [[-3.8, 136], [-5, 140], [-6, 145]]],
  ['ridge', 1.4, [[31, 100], [27, 100.5], [25.5, 103]]],
];
// Everything else goes by areas: [what stands there, how much of it, lat, lng, half height, half width]
const LANDS = [
  ['ripple', 0.42, 23, 4, 7.5, 19], ['ripple', 0.42, 24, 27, 6.5, 9], ['ripple', 0.42, 23, 48, 8, 8.5], ['ripple', 0.36, 39.5, 59, 3.5, 5], ['ripple', 0.36, 33, 56, 3, 4.5],
  ['ripple', 0.4, 26.8, 71, 2.6, 2.6], ['ripple', 0.45, 39, 83, 2.4, 5.5], ['ripple', 0.34, 42.5, 105, 3.2, 8], ['ripple', 0.4, -23.5, 16.5, 5.5, 2.6], ['shrub', 0.4, -24, 22.5, 4, 4],
  ['ripple', 0.3, -24.5, 129, 5.5, 9.5], ['cactus', 0.45, 31, -111.5, 5.5, 5], ['cactus', 0.45, 24.5, -102.5, 3, 3], ['cactus', 0.4, -23.5, -69, 5, 1.4], ['shrub', 0.35, -44, -69, 6, 3],
  ['cactus', 0.35, 14.5, -88, 1.2, 1.6], ['ripple', 0.36, 7, 47.5, 4.5, 3.5], ['cactus', 0.3, -9, -40, 4, 3],
  ['jungle', 0.85, -4, -62, 8.5, 11], ['jungle', 0.85, 0, 21, 5.5, 9.5], ['jungle', 0.75, 6, -6, 2.4, 7], ['jungle', 0.8, 1, 113, 5, 6], ['jungle', 0.8, 0, 102, 5, 4],
  ['jungle', 0.75, -5, 141, 5, 8], ['jungle', 0.6, 20, 97, 8, 5], ['jungle', 0.6, 15, 105, 5, 4], ['jungle', 0.6, 15, -87, 5, 5], ['jungle', 0.5, 11, 76.3, 4, 1.4],
  ['shrub', 0.2, 48, 67, 4.5, 14], ['shrub', 0.2, 41.5, -100.5, 7, 4], ['shrub', 0.2, 46.5, 104, 2.5, 10], ['shrub', 0.25, 33.5, 88, 3, 8], ['shrub', 0.25, -35, -62, 4, 4],
];

const mod = (v) => ((((v + 180) % 360) + 360) % 360) - 180;

// Distance to a line of points, in degrees
function toRidge(lat, lng, points) {
  const k = Math.cos(lat * RAD);
  let best = 99;
  for (let i = 1; i < points.length; i++) {
    const [aLat, aLng] = points[i - 1];
    const ax = mod(aLng - lng) * k;
    const ay = aLat - lat;
    const bx = ax + mod(points[i][1] - aLng) * k; // never the long way around the globe
    const by = points[i][0] - lat;
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(ax + dx * t, ay + dy * t));
  }
  return best;
}

// What grows or stands at a spot, given two throws of the dice. Null for bare ground.
function kindAt(lat, lng, dice, twist) {
  if (icy(lat, lng) || lat > 71) return null;
  for (const [kind, wide, points] of RANGES) if (toRidge(lat, lng, points) < wide) return dice < 0.85 ? kind : null;
  for (const [kind, much, y, x, h, w] of LANDS) {
    if (Math.hypot((lat - y) / h, mod(lng - x) / w) < 1) return dice < much ? (kind === 'jungle' && twist > 0.8 ? 'palm' : kind) : null;
  }
  const far = Math.abs(lat);
  if (lat > 53) return dice < 0.62 ? 'pine' : null;
  if (far > 34) return dice < 0.42 ? (twist < (far - 38) / 16 ? 'pine' : 'tree') : null;
  if (far > 23) return dice < 0.34 ? (twist < 0.6 ? 'tree' : 'palm') : null;
  return dice < 0.32 ? (twist < 0.6 ? 'acacia' : 'palm') : null;
}

const hash = (a, b, c) => {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Distance between two spots of each layer, in degrees. A layer adds to the ones before it. */
export const LAYERS = [4.4, 2.2, 1.1, 0.55];
/** Size of a thing against a full one. */
export const HEIGHTS = { peak: 1.35, ridge: 1.05, pine: 1, tree: 0.9, jungle: 1, palm: 1.05, acacia: 0.95, cactus: 0.85, ripple: 0.85, shrub: 0.5 };

const cells = new Map();

/** Calls `see` for everything that stands within `reach` degrees of a spot, layer by layer. */
export function survey(planet, layer, lat, lng, reach, see) {
  const step = LAYERS[layer];
  const r0 = Math.max(0, Math.floor((90 + lat - reach) / step));
  const r1 = Math.min(Math.floor(180 / step), Math.floor((90 + lat + reach) / step));
  for (let r = r0; r <= r1; r++) {
    const y = -90 + (r + 0.5) * step;
    const round = Math.max(0.15, Math.cos(y * RAD));
    const n = Math.max(6, Math.round((360 * round) / step));
    const half = Math.min(180, reach / round);
    const c0 = Math.floor(((lng - half + 180) * n) / 360);
    const c1 = Math.min(c0 + n - 1, Math.floor(((lng + half + 180) * n) / 360));
    for (let c = c0; c <= c1; c++) {
      const col = ((c % n) + n) % n;
      const key = (layer * 512 + r) * 1024 + col;
      let cell = cells.get(key);
      if (cell === undefined) cells.set(key, (cell = grow(planet, layer, r, col, n, step)));
      if (cell) see(cell);
    }
  }
}

function grow(planet, layer, r, c, n, step) {
  const lat = -90 + (r + 0.5 + (hash(r, c, layer * 7 + 1) - 0.5) * 0.7) * step;
  const lng = -180 + ((c + 0.5 + (hash(r, c, layer * 7 + 2) - 0.5) * 0.7) * 360) / n;
  const who = planet.at(lat, lng, 0);
  if (!who) return null;
  const kind = kindAt(lat, lng, hash(r, c, layer * 7 + 3), hash(r, c, layer * 7 + 4));
  if (!kind) return null;
  // Keep off the borders and the beach, so the map stays easy to read.
  const e = step * 0.2;
  const x = e / Math.max(0.15, Math.cos(lat * RAD));
  if (planet.at(lat + e, lng, 0) !== who || planet.at(lat - e, lng, 0) !== who || planet.at(lat, lng + x, 0) !== who || planet.at(lat, lng - x, 0) !== who) return null;
  const k = Math.cos(lat * RAD);
  return { who, kind, layer, dir: [k * Math.sin(lng * RAD), Math.sin(lat * RAD), k * Math.cos(lng * RAD)], big: 0.8 + hash(r, c, layer * 7 + 5) * 0.4, turn: hash(r, c, layer * 7 + 6) * 6.28 };
}
