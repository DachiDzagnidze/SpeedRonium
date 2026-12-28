// Turns a photograph or a painting into pixel art: few pixels, few colours, ordered dithering.
import { bayer, makeCanvas } from '../../utils/draw';

const COLOURS = 20;
const SPREAD = 20; // how far dithering may push a colour before it is matched

const pictures = new Map(); // url -> { img, wait }

/** Fetches a picture once. The canvas may read it because the host allows other sites to. */
export function loadPicture(url) {
  if (!pictures.has(url)) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    const entry = { img: null };
    entry.wait = new Promise((resolve, reject) => {
      img.onload = () => {
        entry.img = img;
        resolve(img);
      };
      img.onerror = () => {
        pictures.delete(url); // a later card may try again
        reject(new Error('Picture not available'));
      };
    });
    img.src = url;
    pictures.set(url, entry);
  }
  return pictures.get(url).wait;
}

/** The picture if it has already arrived, so a card can be drawn without a flash. */
export const readyPicture = (url) => pictures.get(url)?.img ?? null;

// Splits the box of colours with the widest range until there are enough boxes, then averages each.
function paletteOf(px) {
  const all = [];
  for (let i = 0; i < px.length; i += 4) all.push([px[i], px[i + 1], px[i + 2]]);
  const measure = (list) => {
    const range = [0, 1, 2].map((ch) => {
      let lo = 255;
      let hi = 0;
      for (const c of list) {
        if (c[ch] < lo) lo = c[ch];
        if (c[ch] > hi) hi = c[ch];
      }
      return hi - lo;
    });
    const wide = Math.max(...range);
    return { list, ch: range.indexOf(wide), size: list.length > 1 ? wide * Math.sqrt(list.length) : 0 };
  };
  const boxes = [measure(all)];
  while (boxes.length < COLOURS) {
    const next = boxes.reduce((a, b) => (b.size > a.size ? b : a));
    if (!next.size) break;
    const sorted = next.list.sort((a, b) => a[next.ch] - b[next.ch]);
    const half = sorted.length >> 1;
    boxes.splice(boxes.indexOf(next), 1, measure(sorted.slice(0, half)), measure(sorted.slice(half)));
  }
  return boxes.map(({ list }) => [0, 1, 2].map((ch) => list.reduce((sum, c) => sum + c[ch], 0) / list.length));
}

const drawn = new Map();

/** `img` as pixel art in a w by h canvas. What does not fit is cropped, mostly from the bottom. */
export function pixelArt(img, w, h, paper) {
  const key = `${img.src}|${w}|${h}`;
  if (drawn.has(key)) return drawn.get(key);
  const [c, g] = makeCanvas(w, h);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.fillStyle = paper; // shows through logos and cut-outs
  g.fillRect(0, 0, w, h);
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * 0.2, sw, sh, 0, 0, w, h);

  const data = g.getImageData(0, 0, w, h);
  const px = data.data;
  // Stretch light and dark and warm up the colours a little: small pictures look flat otherwise.
  const greys = [];
  for (let i = 0; i < px.length; i += 4) greys.push(px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11);
  const sorted = [...greys].sort((a, b) => a - b);
  const lo = Math.min(48, sorted[Math.floor(sorted.length * 0.02)]);
  const hi = sorted[Math.floor(sorted.length * 0.98)];
  const gain = Math.min(1.5, 235 / Math.max(60, hi - lo));
  for (let i = 0; i < px.length; i += 4) {
    const grey = greys[i / 4];
    for (let ch = 0; ch < 3; ch++) px[i + ch] = (grey - lo) * gain + 12 + (px[i + ch] - grey) * 1.2;
  }
  const palette = paletteOf(px);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const push = (bayer(x, y) - 0.5) * SPREAD;
      let best = null;
      let near = Infinity;
      for (const p of palette) {
        const d = (px[i] + push - p[0]) ** 2 * 0.3 + (px[i + 1] + push - p[1]) ** 2 * 0.59 + (px[i + 2] + push - p[2]) ** 2 * 0.11;
        if (d < near) [near, best] = [d, p];
      }
      [px[i], px[i + 1], px[i + 2]] = best;
    }
  }
  g.putImageData(data, 0, 0);
  drawn.set(key, c);
  return c;
}
