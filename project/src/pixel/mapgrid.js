// The flat map behind PixelMap.jsx: which country owns each pixel.
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { IDS, majority, paintOwners } from './atlas';
import { toneOf } from './culture';
import { makeCanvas } from './draw';

export const W = 320;
export const H = 162;
const OVER = 4; // each map pixel is decided by a 4x4 block of samples

// A country's own colour, a little darker towards its edges and lighter along the coast
export const tint = (c, to, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k) + parseInt(to.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;

let cached = null;

// Turns the vector atlas into a grid that says which country owns each pixel.
export function buildGrid() {
  if (cached) return cached;
  const projection = geoNaturalEarth1().fitExtent([[2, 2], [W - 2, H - 2]], { type: 'Sphere' });
  const big = geoNaturalEarth1().scale(projection.scale() * OVER).translate(projection.translate().map((v) => v * OVER));
  const fine = paintOwners(big, W * OVER, H * OVER);
  const ids = IDS;
  const owner = new Uint16Array(W * H);
  const size = new Map();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const best = majority(fine, W * OVER, x * OVER, y * OVER, OVER, OVER, 4);
      owner[y * W + x] = best;
      if (best) size.set(ids[best - 1], (size.get(ids[best - 1]) || 0) + 1);
    }
  }
  const sphere = new Uint8Array(W * H);
  const [sc] = makeCanvas(W, H);
  const sg = sc.getContext('2d', { willReadFrequently: true });
  sg.beginPath();
  geoPath(projection, sg)({ type: 'Sphere' });
  sg.fill();
  const sd = sg.getImageData(0, 0, W, H).data;
  for (let i = 0; i < W * H; i++) sphere[i] = sd[i * 4 + 3] > 127 ? 1 : 0;

  const paints = ids.map((id) => [tint(toneOf(id), '#14234a', 0.22), tint(toneOf(id), '#14234a', 0.28), tint(toneOf(id), '#14234a', 0.52), tint(toneOf(id), '#ffffff', 0.1)]);
  cached = { owner, ids, size, sphere, projection, paints };
  return cached;
}

/** Works the map out ahead of time, in a quiet moment, so that nothing stutters when it is shown. Returns a way to call it off. */
export function prepareMap(after = 4000) {
  const timer = setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(buildGrid, { timeout: 4000 }) : buildGrid()), after);
  return () => clearTimeout(timer);
}
