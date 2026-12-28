// Turns the vector world atlas into "which country owns this pixel" for any projection.
import { geoPath } from 'd3-geo';
import { feature, neighbors } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-50m.json';
import { makeCanvas } from '../../utils/draw';

export const FEATURES = feature(worldAtlas, worldAtlas.objects.countries).features;
export const IDS = FEATURES.map((f) => (f.id ? String(f.id) : f.properties?.name === 'Kosovo' ? 'XKX' : null));

/** For each country, in the order of IDS, the places in that list of those it shares a border with. */
export const neighbours = () => neighbors(worldAtlas.objects.countries.geometries);

// Returns a w*h array holding feature index + 1, or 0 for sea and blurred edges.
export function paintOwners(projection, w, h) {
  const [c] = makeCanvas(w, h);
  const g = c.getContext('2d', { willReadFrequently: true });
  const path = geoPath(projection, g);
  const byColor = new Map();
  FEATURES.forEach((f, i) => {
    const n = i + 1;
    const rgb = [n & 255, (n * 37) & 255, (n * 101) & 255];
    byColor.set((rgb[0] << 16) | (rgb[1] << 8) | rgb[2], n);
    g.fillStyle = `rgb(${rgb.join(',')})`;
    g.beginPath();
    path(f);
    g.fill();
  });
  const data = g.getImageData(0, 0, w, h).data;
  const owner = new Uint16Array(w * h);
  for (let i = 0; i < owner.length; i++) {
    const o = i * 4;
    if (data[o + 3] === 255) owner[i] = byColor.get((data[o] << 16) | (data[o + 1] << 8) | data[o + 2]) || 0;
  }
  return owner;
}

// The country that covers most of a block of pixels, if it covers enough of it.
export function majority(owner, w, x0, y0, bw, bh, needed) {
  let best = 0;
  let most = needed;
  const votes = new Map();
  for (let y = y0; y < y0 + bh; y++) {
    for (let x = x0; x < x0 + bw; x++) {
      const n = owner[y * w + (((x % w) + w) % w)];
      if (!n) continue;
      const v = (votes.get(n) || 0) + 1;
      votes.set(n, v);
      if (v > most) {
        best = n;
        most = v;
      }
    }
  }
  return best;
}
