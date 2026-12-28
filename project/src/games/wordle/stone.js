// Scenery that carries the Wordle board: a mossy standing stone on a floating patch of meadow.
import { dither, rect, rng } from '../../utils/draw';
import { INK } from '../../scene/props';

const CORNER = [8, 6, 4, 3, 2, 2, 1, 1]; // how far each of the first rows is cut in, for the rounded top

/** A standing stone that fills the canvas. It has no lower edge, because it stands in the grass. */
export function drawSlab(g, w, h) {
  const r = rng(w * 31 + h);
  const shape = (color, left, top, right) => {
    for (let y = top; y < h; y++) {
      const cut = CORNER[y - top] ?? 0;
      rect(g, color, left + cut, y, w - left - right - cut * 2, 1);
    }
  };
  shape(INK, 0, 0, 0);
  shape('#35505c', 1, 1, 1);
  shape('#86a4aa', 1, 1, 4);
  shape('#4f6b76', 3, 3, 4);

  // It gets darker towards the ground.
  g.fillStyle = dither(g, '#3d5762', 0.3);
  g.fillRect(3, Math.round(h * 0.42), w - 7, Math.round(h * 0.28));
  g.fillStyle = dither(g, '#3d5762', 0.65);
  g.fillRect(3, Math.round(h * 0.7), w - 7, h);

  for (let i = 0; i < (w * h) / 70; i++) rect(g, r() < 0.5 ? '#648490' : '#3a545f', 4 + r() * (w - 12), 5 + r() * (h - 6), 1 + r() * 3, 1);
  for (const [x0, y0, dir] of [[1, h * 0.3, 1], [w - 2, h * 0.52, -1], [1, h * 0.76, 1], [w - 2, h * 0.14, -1]]) {
    let [x, y] = [x0, y0];
    for (let i = 0; i < 11; i++) {
      rect(g, '#253b46', x, y, 1, 1);
      rect(g, '#7594a0', x, y + 1, 1, 1);
      x += dir * (r() < 0.7 ? 1 : 0);
      y += r() < 0.6 ? 1 : 0;
    }
  }

  // Moss hangs over the top and climbs up both feet.
  let hang = 3;
  let drip = 0;
  for (let x = 1; x < w - 1; x++) {
    const side = Math.min(x, w - 1 - x);
    const top = 1 + CORNER.findIndex((cut) => cut < side || cut === 1);
    hang = Math.max(2, Math.min(4, hang + Math.round(r() * 2 - 1)));
    drip = drip > 0 ? drip - 1.5 : r() < 0.07 ? 5 + r() * 4 : 0;
    const len = Math.round(hang + drip);
    rect(g, '#2f7d55', x, top, 1, len + 1);
    rect(g, '#4fae70', x, top, 1, len);
    rect(g, '#93e59a', x, top, 1, 1);
    const climb = Math.round(Math.max(0, 15 - side) * 0.7 + r() * 3 - 1);
    if (climb > 0) {
      rect(g, '#2f7d55', x, h - climb - 1, 1, climb + 1);
      rect(g, '#4fae70', x, h - climb + 1, 1, climb);
    }
  }
}

export const LEDGE_TOP = 4; // rows of blades and flowers above the ground the hero stands on

/** A long island of grass and earth, thin at both ends. */
export function drawLedge(g, w, h) {
  const r = rng(w * 17 + 5);
  const deep = h - LEDGE_TOP - 2;
  let rough = 0;
  let last = 0;
  for (let x = 0; x < w; x++) {
    const side = Math.min(x, w - 1 - x);
    rough = Math.max(-3, Math.min(0, rough + Math.round(r() * 2 - 1)));
    const earth = side === 0 ? 2 : Math.max(3, Math.min(deep, Math.round(3 + side * 0.45) + rough));
    rect(g, INK, x, LEDGE_TOP, 1, Math.max(earth, last) + 1);
    last = earth;
    if (side === 0) continue;
    rect(g, '#7a5240', x, LEDGE_TOP, 1, earth);
    rect(g, '#5a3a30', x, LEDGE_TOP + earth * 0.62, 1, earth - Math.round(earth * 0.62));
    if (r() < 0.12) rect(g, '#a5765a', x, LEDGE_TOP + 4 + r() * Math.max(0, earth - 6), 1, 1);
    const grass = Math.min(earth, 3 + Math.round(r() * 1.6));
    rect(g, '#2f8263', x, LEDGE_TOP, 1, grass);
    rect(g, '#5fc07a', x, LEDGE_TOP, 1, grass - 1);
    rect(g, '#93e59a', x, LEDGE_TOP, 1, 1);
    if (r() < 0.2) rect(g, r() < 0.5 ? '#5fc07a' : '#93e59a', x, LEDGE_TOP - 1 - Math.round(r()), 1, 2);
    if (r() < 0.022 && side > 6) {
      const petal = r() < 0.5 ? '#fdf3dc' : '#ffb0cc';
      rect(g, '#2f8263', x, 2, 1, LEDGE_TOP - 2);
      rect(g, petal, x - 1, 1, 3, 1);
      rect(g, petal, x, 0, 1, 3);
      rect(g, '#ffcf3f', x, 1, 1, 1);
    }
  }
}
