// Low-level helpers for drawing crisp pixel art on a low-resolution canvas.

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return [c, g];
}

// Seeded random so a landscape looks the same every time it is drawn.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rect(g, color, x, y, w, h) {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function disc(g, color, cx, cy, r) {
  g.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y + r * 0.8));
    g.fillRect(Math.round(cx) - half, Math.round(cy) + y, half * 2 + 1, 1);
  }
}

// Isosceles triangle standing on `base`, lit on the left and shaded on the right.
export function peak(g, lit, dark, cx, base, h, halfW) {
  for (let i = 0; i < h; i++) {
    const hw = Math.max(1, Math.round(((i + 1) / h) * halfW));
    const y = base - h + i;
    rect(g, lit, cx - hw, y, hw, 1);
    rect(g, dark, cx, y, hw, 1);
  }
}

// Rolling silhouette that tiles seamlessly across `w`.
export function ridge(g, color, w, base, height, amp, seed, step = 2) {
  const r = rng(seed);
  const waves = [1, 2, 3, 5, 8].map((k) => ({ k, p: r() * 6.283, a: r() / Math.sqrt(k) }));
  const total = waves.reduce((s, v) => s + v.a, 0);
  g.fillStyle = color;
  for (let x = 0; x < w; x += step) {
    let v = 0;
    for (const { k, p, a } of waves) v += a * Math.sin((x / w) * 6.283 * k + p);
    const h = Math.max(1, Math.round(height + (v / total) * amp));
    g.fillRect(x, base - h, step, h);
  }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

const ditherTiles = new Map();
// 4x4 ordered-dither tile: `level` 0..1 is how much of it is filled.
export function dither(g, color, level) {
  const n = Math.max(0, Math.min(16, Math.round(level * 16)));
  const key = `${color}|${n}`;
  if (!ditherTiles.has(key)) {
    const [c, t] = makeCanvas(4, 4);
    t.fillStyle = color;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) if (bayer(x, y) < n / 16) t.fillRect(x, y, 1, 1);
    }
    ditherTiles.set(key, c);
  }
  return g.createPattern(ditherTiles.get(key), 'repeat');
}

// Banded sky with dithered seams between colours.
export function paintSky(g, colors, w, h) {
  const band = h / colors.length;
  colors.forEach((c, i) => {
    rect(g, c, 0, Math.floor(i * band), w, Math.ceil(band) + 1);
  });
  for (let i = 1; i < colors.length; i++) {
    const y = Math.floor(i * band);
    const seam = Math.max(2, Math.floor(band * 0.3));
    g.fillStyle = dither(g, colors[i], 0.25);
    g.fillRect(0, y - seam * 2, w, seam);
    g.fillStyle = dither(g, colors[i], 0.5);
    g.fillRect(0, y - seam, w, seam);
  }
}

export function cloud(g, light, shade, x, y, size, r) {
  const n = 3 + Math.floor(r() * 3);
  const lumps = Array.from({ length: n }, (_, i) => ({
    x: x + i * size * 0.95,
    r: Math.round(size * (0.55 + r() * 0.6) * (i === 0 || i === n - 1 ? 0.62 : 1)),
  }));
  for (const l of lumps) disc(g, shade, l.x, y - l.r * 0.3, l.r);
  for (const l of lumps) disc(g, light, l.x - 1, y - l.r * 0.3 - 2, Math.max(1, l.r - 1));
  g.clearRect(Math.floor(x - size * 2), Math.round(y + size * 0.3), Math.ceil(size * (n + 4)), size * 2);
}
