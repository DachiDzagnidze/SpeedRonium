// Builds the 3D models that stand on the globe. Every model is a little stack of blocks,
// shaped from the flat plans in landmarks.js and turned into one mesh of outer faces.
import { BufferAttribute, BufferGeometry } from 'three';
import { ART, INKS } from './landmarks';

// How a plan becomes solid:
//   quad   the same from all four sides, with parts such as corner towers kept apart
//   hull   the same from all four sides, columns crossing in a grid
//   round  turned on a lathe
//   slab   pushed straight back by n blocks
//   puff   swollen like a cushion, at most n blocks to each side
//   beast  an animal seen from the side; from row n down the legs stand apart
//   lay    seen from above, n blocks high
//   cross  two flat plans standing through each other
//   gable  a hall with columns all around under a roof with two slopes, n blocks deep
const SHAPE = {
  peak: 'round', ridge: 'round', pine: 'round', tree: 'round', jungle: 'round', palm: 'cross', acacia: 'round', cactus: 'cross', ripple: 'round', shrub: 'round',
  eiffel: 'quad', bigben: 'quad', torii: 'slab 3', taj: 'quad', roo: 'puff 2', moai: 'puff 3', ball: 'round', violin: 'slab 3', flame: 'round',
  pig: 'puff 3', pearl: 'puff 3', shell: 'puff 2', tiger: 'puff 3', lion: 'beast 6', moose: 'beast 8', fish: 'puff 2', bison: 'beast 7', waffle: 'slab 3', bluehole: 'lay 1',
  mask: 'puff 2', dragon: 'puff 1', llama: 'beast 9', bridge: 'slab 5', elephant: 'beast 7', mosque: 'quad', rose: 'puff 3', drum: 'round', angkor: 'quad',
  arch: 'slab 4', flower: 'puff 1', frog: 'puff 3', tie: 'slab 2', car: 'slab 7', castle: 'quad', volcano: 'round', brick: 'hull', salt: 'puff 3',
  parrot: 'puff 2', baseball: 'round', tortoise: 'puff 4', wave: 'slab 5', turtle: 'lay 2', bike: 'slab 1', laptop: 'slab 3', shield: 'slab 2',
  lalibela: 'lay 5', rugby: 'puff 3', santahat: 'puff 3', hippo: 'puff 3', bird: 'puff 2', gate: 'slab 5', temple: 'gable 13', kente: 'slab 1',
  nutmeg: 'puff 3', maya: 'quad', cashew: 'puff 2', falls: 'slab 5', cube: 'hull', geyser: 'round', lizard: 'beast 4', rug: 'lay 1', ziggurat: 'quad',
  clover: 'puff 1', orange: 'puff 4', olive: 'puff 2', cocoa: 'round', bolt: 'slab 3', petra: 'slab 4', rocket: 'round', giraffe: 'beast 10',
  sunrise: 'slab 4', star: 'puff 1', balltower: 'round', yurt: 'round', horse: 'beast 6', stupa: 'round', note: 'slab 2', cedar: 'round', hat: 'round',
  ruins: 'slab 4', stamp: 'slab 1', amber: 'round', baobab: 'round', petronas: 'slab 3', hut: 'quad', mudmosque: 'slab 7', cross: 'slab 2', sail: 'puff 2',
  stonemoney: 'slab 2', train: 'slab 5', dodo: 'puff 3', grapes: 'puff 3', racecar: 'slab 5', mountain: 'round', everest: 'puff 5', kili: 'round',
  tablemt: 'slab 7', pitons: 'puff 4', tagine: 'round', shrimp: 'puff 2', camel: 'beast 7', dune: 'puff 4', island: 'puff 3', kiwi: 'puff 3', mic: 'round',
  ship: 'slab 5', viking: 'puff 2', truck: 'slab 5', jeepney: 'slab 5', jelly: 'round', paradise: 'puff 2', harp: 'slab 2', pierogi: 'puff 4',
  rooster: 'puff 2', trophy: 'round', gorilla: 'puff 3', bat: 'puff 1', basil: 'quad', sunflower: 'puff 1', monkey: 'puff 3', pinklake: 'slab 5',
  raspberry: 'round', gem: 'slab 4', supertree: 'round', lake: 'slab 5', antelope: 'beast 7', tea: 'puff 3', cheese: 'slab 5', boba: 'round',
  croc: 'beast 4', mudhut: 'slab 5', whale: 'puff 3', steelpan: 'round', bluedoor: 'slab 3', balloon: 'round', crater: 'round', tv: 'slab 5', crane: 'puff 2',
  burj: 'quad', mate: 'round', bluedome: 'quad', dome: 'quad', pho: 'puff 4', dragonblood: 'round', stonecity: 'slab 5', eagle: 'slab 1', skis: 'slab 2',
  film: 'slab 2', dala: 'beast 6', emerald: 'slab 4', lapis: 'slab 4', bluefrog: 'puff 3', apricot: 'puff 4', sagrada: 'quad',
};
// Models put together from several plans: [plan, shape, x, y, z]
const SETS = {
  pyramid: [['pyramid', 'quad', -2, 0, -2], ['pyramid2', 'quad', 6, 0, 4]],
  meroe: [['meroe', 'quad', -3, 0, -1], ['meroe2', 'quad', 4, 0, 2], ['meroe2', 'quad', 2, 0, -5]],
  christ: [['christ', 'slab 3', 0, 3, 0], ['hill', 'round', 0, 0, 0]],
  liberty: [['liberty', 'puff 2', 1, 5, 0], ['pedestal', 'quad', 0, 0, 0]],
  wall: [['walltower', 'hull', 0, 0, 0], ['wall', 'slab 3', 0, 0, 0]],
  pisa: [['pisa', 'round lean', -1, 0, 0]],
  svan: [['svan', 'quad', -2, 0, 0], ['house', 'quad', 5, 0, 2]],
  windmill: [['mill', 'round', 0, 0, 0]],
};
// Parts that keep turning: [plan, shape, height of the axle, how far in front]
const SPINS = { windmill: ['sails', 'slab 1', 8.5, 4] };
export const FLOATS = new Set(['balloon']);

const CODES = Object.keys(INKS);

// Fills blocks into a map of "x,y,z" -> letter. The middle of the plan is x = z = 0, its foot y = 0.
function carve(blocks, plan, shape, [ox, oy, oz] = [0, 0, 0]) {
  const rows = ART[plan].split('/');
  const h = rows.length;
  const w = rows[0].length;
  const mid = (w - 1) / 2;
  const [kind, arg] = shape.split(' ');
  const n = Number(arg) || 0;
  const at = (c, r) => (rows[r]?.[c] && rows[r][c] !== '.' ? rows[r][c] : null);
  const put = (c, r, z, color) => {
    const x = Math.round(c - mid + ox + (arg === 'lean' ? Math.floor((h - 1 - r) / 3) : 0));
    blocks.set(`${x},${h - 1 - r + oy},${Math.round(z + oz)}`, color);
  };
  // Which part of a row a block belongs to, counted from the outside in.
  const part = (c, r) => {
    let a = c;
    let b = c;
    while (at(a - 1, r)) a--;
    while (at(b + 1, r)) b++;
    return Math.min(a, w - 1 - b);
  };
  const deep = (c, r) => {
    let d = 1;
    while (d < 6 && [[d, 0], [-d, 0], [0, d], [0, -d]].every(([x, y]) => at(c + x, r + y) || (y > 0 && r + y >= h))) d++;
    return d;
  };
  const slope = rows.findIndex((row) => !row.includes('.'));
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (kind === 'lay') {
        if (at(c, r)) for (let y = 0; y < n; y++) blocks.set(`${Math.round(c - mid + ox)},${y + oy},${Math.round(r - (h - 1) / 2 + oz)}`, at(c, r));
        continue;
      }
      if (kind === 'round') {
        for (let k = 0; k < w; k++) {
          const x = c - mid;
          const z = k - mid;
          const reach = Math.hypot(x, z);
          const rim = Math.min(w - 1, Math.floor(mid + reach + 0.35));
          if (reach > mid + 0.3 || !at(rim, r)) continue;
          put(c, r, z, (Math.abs(z) >= Math.abs(x) ? at(c, r) : at(k, r)) || at(rim, r));
        }
        continue;
      }
      const color = at(c, r);
      if (!color) continue;
      if (kind === 'cross') {
        put(c, r, 0, color);
        put(mid, r, c - mid, color);
      } else if (kind === 'slab') for (let k = 0; k < n; k++) put(c, r, k - (n - 1) / 2, color);
      else if (kind === 'puff') {
        const d = Math.min(n, deep(c, r));
        for (let z = -d; z <= d; z++) put(c, r, z, color);
      } else if (kind === 'beast') {
        if (r >= n) for (const z of [-2, 2]) put(c, r, z, color);
        else {
          const d = Math.min(2, deep(c, r));
          for (let z = -d; z <= d; z++) put(c, r, z, color);
        }
      } else if (kind === 'gable') {
        const back = (n - 1) / 2;
        for (let z = -back; z <= back; z++) {
          const open = rows[r].includes('.') && r > slope;
          if (!open || Math.round(z + back) % 2 === 0) put(c, r, z, color);
        }
      } else {
        for (let k = 0; k < w; k++) {
          const other = at(k, r);
          if (!other || (kind === 'quad' && part(c, r) !== part(k, r))) continue;
          put(c, r, k - mid, Math.abs(k - mid) >= Math.abs(c - mid) ? color : other);
        }
      }
    }
  }
}

const RIM = 0.42; // thickness of the ink outline, in blocks

// Turns blocks into quads: outer faces only, joined where the colour is the same, plus an ink shell around it all.
function mesh(blocks) {
  const pos = [];
  const normal = [];
  const color = [];
  const ink = [];
  const cells = [...blocks].map(([key, c]) => [...key.split(',').map(Number), CODES.indexOf(c)]);
  const rgb = CODES.map((c) => [1, 3, 5].map((k) => parseInt(INKS[c].slice(k, k + 2), 16) / 255));
  const lo = [0, 1, 2].map((i) => Math.min(...cells.map((c) => c[i])));
  const size = [0, 1, 2].map((i) => Math.max(...cells.map((c) => c[i])) - lo[i] + 1);
  const grid = new Int8Array(size[0] * size[1] * size[2]).fill(-1);
  const index = (p) => (p[0] * size[1] + p[1]) * size[2] + p[2];
  for (const [x, y, z, c] of cells) grid[index([x - lo[0], y - lo[1], z - lo[2]])] = c;
  const get = (p) => (p.some((v, i) => v < 0 || v >= size[i]) ? -1 : grid[index(p)]);

  const quad = (axis, dir, level, u0, v0, u1, v1, c, shell) => {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const grow = shell ? RIM : 0;
    const corner = (a, b) => {
      const p = [0, 0, 0];
      p[axis] = level + (dir > 0 ? 1 : 0) + dir * grow + lo[axis];
      p[u] = a + lo[u];
      p[v] = b + lo[v];
      // Blocks sit around the middle, not beside it.
      return [p[0] - 0.5, p[1], p[2] - 0.5];
    };
    const a = corner(u0 - grow, v0 - grow);
    const b = corner(u1 + grow, v0 - grow);
    const d = corner(u1 + grow, v1 + grow);
    const e = corner(u0 - grow, v1 + grow);
    const order = dir > 0 ? [a, b, d, a, d, e] : [a, d, b, a, e, d];
    for (const q of order) {
      pos.push(...q);
      const nrm = [0, 0, 0];
      nrm[axis] = dir;
      normal.push(...nrm);
      color.push(...(shell ? [0.078, 0.125, 0.235] : rgb[c]));
      ink.push(shell ? 1 : 0);
    }
  };

  for (let axis = 0; axis < 3; axis++) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const dir of [1, -1]) {
      for (const shell of [false, true]) {
        for (let level = 0; level < size[axis]; level++) {
          const face = new Int8Array(size[u] * size[v]).fill(-1);
          for (let a = 0; a < size[u]; a++) {
            for (let b = 0; b < size[v]; b++) {
              const p = [0, 0, 0];
              p[axis] = level;
              p[u] = a;
              p[v] = b;
              const c = get(p);
              p[axis] = level + dir;
              if (c >= 0 && get(p) < 0) face[a * size[v] + b] = shell ? 0 : c;
            }
          }
          for (let a = 0; a < size[u]; a++) {
            for (let b = 0; b < size[v]; b++) {
              const c = face[a * size[v] + b];
              if (c < 0) continue;
              let bb = b + 1;
              while (bb < size[v] && face[a * size[v] + bb] === c) bb++;
              let aa = a + 1;
              grow: for (; aa < size[u]; aa++) for (let k = b; k < bb; k++) if (face[aa * size[v] + k] !== c) break grow;
              for (let i = a; i < aa; i++) for (let k = b; k < bb; k++) face[i * size[v] + k] = -1;
              quad(axis, dir, level, a, b, aa, bb, c, shell);
            }
          }
        }
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geo.setAttribute('tone', new BufferAttribute(new Float32Array(color), 3));
  geo.setAttribute('ink', new BufferAttribute(new Float32Array(ink), 1));
  return { geo, size, lo };
}

const cache = new Map();

/** { geo, wide, tall, spin: { geo, y, z } } for a model by name. Sizes are in blocks. */
export function modelOf(name) {
  if (cache.has(name)) return cache.get(name);
  const blocks = new Map();
  const list = SETS[name] || [[name, SHAPE[name], 0, 0, 0]];
  // The first part wins where two overlap.
  for (const [plan, shape, ...at] of [...list].reverse()) carve(blocks, plan, shape, at);
  const { geo, size } = mesh(blocks);
  const model = { geo, wide: Math.max(size[0], size[2]), tall: size[1], spin: null };
  if (SPINS[name]) {
    const [plan, shape, y, z] = SPINS[name];
    const part = new Map();
    carve(part, plan, shape, [0, -(ART[plan].split('/').length - 1) / 2, 0]);
    model.spin = { geo: mesh(part).geo, y, z };
  }
  cache.set(name, model);
  return model;
}

export const hasModel = (name) => Boolean(SETS[name] || SHAPE[name]);
