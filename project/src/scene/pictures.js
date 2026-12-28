// Small still pictures of the worlds, painted with the same brushes as the big background.
import { WORLDS } from './worlds';
import { STRIP, mod } from './props';
import { bayer, disc, dither, makeCanvas, paintSky, rect, rng } from '../utils/draw';

const TALL = 130; // layers are painted this tall and cropped from the bottom
const layerCache = new Map();

function layersOf(id) {
  if (!layerCache.has(id)) {
    const r = rng(id.length * 7919 + id.charCodeAt(0));
    layerCache.set(id, WORLDS[id].layers.map(([, draw]) => {
      const [c, g] = makeCanvas(STRIP, TALL);
      draw(g, TALL, r);
      return c;
    }));
  }
  return layerCache.get(id);
}

/** Paints the world `id` into a new w by h canvas. */
export function postcard(id, w, h) {
  const def = WORLDS[id];
  const [c, g] = makeCanvas(w, h);
  const G = h - Math.max(5, Math.round(h * 0.13));
  paintSky(g, def.sky, w, G + 1);
  if (def.stars) {
    const r = rng(id.charCodeAt(1));
    for (let i = 0; i < w / 5; i++) rect(g, i % 4 ? '#a9bbea' : '#ffffff', r() * w, r() * G * 0.6, 1, 1);
  }
  if (def.orb) {
    const { x, y, r, color, halo } = def.orb;
    const size = Math.round(Math.min(r, h * 0.2));
    g.fillStyle = dither(g, halo, 0.3);
    g.beginPath(); g.arc(x * w, y * G, size * 2, 0, 7); g.fill();
    disc(g, color, x * w, y * G, size);
  }
  layersOf(id).forEach((layer, i) => {
    for (let x = -mod(def.view ?? 0, STRIP); x < w; x += STRIP) g.drawImage(layer, x, G - TALL);
    if (def.water?.after !== i) return;
    const top = G - def.water.y;
    rect(g, def.water.tint, 0, top, w, def.water.h);
    for (let k = 0; k < w / 6; k++) rect(g, def.water.shine, mod(k * 41, w), top + ((k * 7) % def.water.h), 2 + (k % 4), 1);
  });
  rect(g, def.ground.body, 0, G, w, h - G);
  rect(g, def.ground.top, 0, G, w, 2);
  return c;
}

/** Same picture, but its left edge dissolves so it can be laid over its neighbour. */
export function fadedPostcard(id, w, h, fade) {
  const c = postcard(id, w, h);
  const g = c.getContext('2d');
  for (let x = 0; x < fade; x++) for (let y = 0; y < h; y++) if (x / fade < bayer(x, y)) g.clearRect(x, y, 1, 1);
  return c;
}
