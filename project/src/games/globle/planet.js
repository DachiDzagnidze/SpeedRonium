// The voxel planet: which cells are land, who owns them and what colour they are, in four sizes of block.
import { geoEquirectangular } from 'd3-geo';
import { IDS, paintOwners } from './atlas';
import { toneOf } from './culture';

const FINE = 8; // samples per degree, which is also the smallest block
const GW = 360 * FINE;
const GH = 180 * FINE;
const RAD = Math.PI / 180;
/** Size of a block in degrees, from far away to very near. */
export const STEPS = [1, 0.5, 0.25, 0.125];
/** Size of the tiles that the finer blocks are made in, in degrees. The coarsest level is one piece. */
export const TILES = [0, 30, 15, 7.5];

export const hex = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16) / 255);
export const toDir = (lat, lng) => {
  const c = Math.cos(lat * RAD);
  return [c * Math.sin(lng * RAD), Math.sin(lat * RAD), c * Math.cos(lng * RAD)];
};
export const toLatLng = ([x, y, z]) => [Math.asin(Math.max(-1, Math.min(1, y))) / RAD, Math.atan2(x, z) / RAD];

const SNOW = [234, 243, 251];
const near = (lat, lng, [a, b, reach]) => {
  const dx = ((((lng - b) % 360) + 540) % 360) - 180;
  return Math.hypot(lat - a, dx * Math.cos(lat * RAD)) / reach;
};
/** Always white: Antarctica, the far north and the ice of Greenland. */
export const icy = (lat, lng) => lat < -60 || lat > 77 || (lat > 59 && lng > -56 && lng < -18 && near(lat, lng, [72, -40, 14]) < 1.1);

// The painted map leaves hairline gaps where two countries meet. Close them, without touching the coast.
function heal(fine) {
  const src = fine.slice();
  for (let y = 0; y < GH; y++) {
    const up = Math.max(0, y - 1) * GW;
    const down = Math.min(GH - 1, y + 1) * GW;
    for (let x = 0; x < GW; x++) {
      const i = y * GW + x;
      if (src[i]) continue;
      const w = src[y * GW + ((x + GW - 1) % GW)];
      const e = src[y * GW + ((x + 1) % GW)];
      const n = src[up + x];
      const s = src[down + x];
      const [l, r] = [(x + GW - 1) % GW, (x + 1) % GW];
      const [nw, ne, sw, se] = [src[up + l], src[up + r], src[down + l], src[down + r]];
      if ((w && e) || (n && s) || (nw && se && (w || e || n || s)) || (ne && sw && (w || e || n || s))) fine[i] = w || n || e || s;
    }
  }
}

let cached = null;

export function buildPlanet() {
  if (cached) return cached;
  const projection = geoEquirectangular().scale(GW / (2 * Math.PI)).translate([GW / 2, GH / 2]);
  const fine = paintOwners(projection, GW, GH);
  heal(fine);
  heal(fine); // once more, for spots where three countries meet
  const tones = IDS.map((id) => hex(toneOf(id)).map((v) => Math.round(v * 255)));

  // Land in square degrees, as they are at the equator
  const area = new Float64Array(IDS.length + 1);
  for (let y = 0; y < GH; y++) {
    const cell = Math.cos((90 - (y + 0.5) / FINE) * RAD) / FINE ** 2;
    for (let x = 0; x < GW; x++) area[fine[y * GW + x]] += cell;
  }

  // Every size of block goes around the globe in rings, with fewer blocks towards the poles.
  const ringOf = (step, i) => {
    const lat = -90 + (i + 0.5) * step;
    return { lat, n: Math.max(6, Math.round((360 / step) * Math.cos(lat * RAD))) };
  };
  const votes = new Uint16Array(IDS.length + 1);
  // Who owns most of a block, as long as enough of it is land
  const ownerAt = (step, i, j) => {
    const count = Math.round(180 / step);
    if (i < 0 || i >= count) return 0;
    const { n } = ringOf(step, i);
    j = (j + n) % n;
    const bh = Math.round(step * FINE);
    const y0 = GH - (i + 1) * bh;
    const x0 = Math.floor((j * GW) / n);
    const bw = Math.max(1, Math.floor(((j + 1) * GW) / n) - x0);
    if (bw * bh === 1) return fine[y0 * GW + x0];
    let best = 0;
    let most = bw * bh * 0.3;
    for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) votes[fine[y * GW + x]]++;
    for (let y = y0; y < y0 + bh; y++) {
      for (let x = x0; x < x0 + bw; x++) {
        const who = fine[y * GW + x];
        if (who && votes[who] > most) {
          best = who;
          most = votes[who];
        }
        votes[who] = 0;
      }
    }
    return best;
  };

  /** All blocks of one tile, ready for the graphics card, or null when it is all sea. */
  const tile = (level, tx = 0, ty = 0) => {
    const step = STEPS[level];
    const size = TILES[level] || 360;
    const rows = Math.min(180, size) / step;
    const dir = [];
    const span = [];
    const skin = [];
    for (let i = ty * rows; i < (ty + 1) * rows; i++) {
      const { lat, n } = ringOf(step, i);
      const wide = ((Math.cos(lat * RAD) * 360) / n) * RAD * 1.05;
      const from = Math.ceil((tx * size * n) / 360 - 0.5);
      const to = Math.min(n, Math.ceil(((tx + 1) * size * n) / 360 - 0.5));
      if (from >= to) continue;
      // The rings above and below have other counts, so look up the block that touches the middle of this one.
      const beside = (k, j) => (k < 0 || k * step >= 180 ? -1 : ownerAt(step, k, Math.floor(((j + 0.5) * ringOf(step, k).n) / n)));
      let west = ownerAt(step, i, from - 1);
      let who = ownerAt(step, i, from);
      for (let j = from; j < to; j++) {
        const east = ownerAt(step, i, j + 1);
        if (who) {
          const north = beside(i + 1, j);
          const south = beside(i - 1, j);
          const lng = -180 + ((j + 0.5) * 360) / n;
          dir.push(...toDir(lat, lng));
          span.push(wide, step * RAD * 1.05);
          // Which sides need a line: 1 and 2 for a neighbour to the east or north, 4 to 32 for the sea around it.
          const edge = (east && east !== who ? 1 : 0) + (north > 0 && north !== who ? 2 : 0) + (east ? 0 : 4) + (north ? 0 : 8) + (west ? 0 : 16) + (south ? 0 : 32);
          skin.push(...(icy(lat, lng) ? SNOW : tones[who - 1]), 255, who, edge, 0, 0);
        }
        west = who;
        who = east;
      }
    }
    if (!dir.length) return null;
    return { count: dir.length / 3, dir: new Float32Array(dir), span: new Float32Array(span), skin: new Uint8Array(skin) };
  };

  // How close each patch of sea is to land, so shores can be paler than the deep.
  const SW = 360;
  const SH = 180;
  let shore = new Float32Array(SW * SH);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) shore[y * SW + x] = fine[(y + 0.5) * FINE * GW + (x + 0.5) * FINE] ? 1 : 0;
  for (let pass = 0; pass < 4; pass++) {
    const next = new Float32Array(SW * SH);
    for (let y = 0; y < SH; y++) {
      for (let x = 0; x < SW; x++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = Math.max(0, Math.min(SH - 1, y + dy));
          for (let dx = -1; dx <= 1; dx++) sum += shore[yy * SW + ((x + dx * 2 + SW) % SW)];
        }
        next[y * SW + x] = sum / 9;
      }
    }
    shore = next;
  }
  const sea = new Uint8Array(SW * SH);
  // Row 0 of a texture is the bottom, so flip it to run from south to north.
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) sea[(SH - 1 - y) * SW + x] = Math.min(255, shore[y * SW + x] * 420);

  // The country at this spot. It forgives a miss by `reach` degrees around borders and small islands.
  const at = (lat, lng, reach = 0.5) => {
    const x = Math.floor((lng + 180) * FINE);
    const y = Math.floor((90 - lat) * FINE);
    const r = Math.max(1, Math.round((reach * FINE) / 2));
    for (const [dx, dy] of reach ? [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [2 * r, 0], [-2 * r, 0]] : [[0, 0]]) {
      const n = fine[Math.max(0, Math.min(GH - 1, y + dy)) * GW + ((x + dx + GW) % GW)];
      if (n) return n;
    }
    return 0;
  };

  // The middle of a country can lie in the sea or next door. This finds a spot nearby that is well inside it.
  const homeOf = (id, lat, lng) => {
    const who = IDS.indexOf(id) + 1;
    const side = Math.sqrt(area[who] || 0);
    const inside = (a, b, room) => {
      const x = room / Math.max(0.2, Math.cos(a * RAD));
      return at(a, b, 0) === who && (!room || [[room, 0], [-room, 0], [0, x], [0, -x]].every(([p, q]) => at(a + p, b + q, 0) === who));
    };
    if (!who || side < 0.1) return [lat, lng];
    for (const room of [0.2, 0.1, 0.05, 0]) {
      if (inside(lat, lng, side * room)) return [lat, lng];
      let best = null;
      const step = Math.max(1 / FINE, side / 24);
      const far = Math.ceil((room ? side * 0.5 : side + 4) / step);
      for (let i = -far; i <= far; i++) {
        for (let j = -far; j <= far; j++) {
          const d = Math.hypot(i, j);
          if (d > far || (best && d >= best.d)) continue;
          const spot = [lat + i * step, lng + (j * step) / Math.max(0.2, Math.cos(lat * RAD))];
          if (inside(...spot, side * room)) best = { d, spot };
        }
      }
      if (best) return best.spot;
    }
    return [lat, lng];
  };

  cached = {
    tile, at, homeOf,
    ids: IDS,
    sea: { data: sea, w: SW, h: SH },
    indexOf: new Map(IDS.map((id, i) => [id, i + 1])),
    areaOf: (id) => area[IDS.indexOf(id) + 1] || 0,
  };
  return cached;
}
