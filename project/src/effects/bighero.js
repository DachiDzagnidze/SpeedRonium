// The hero seen from the front and from very close by, for when they jump against the inside of the screen.
import { drawHat } from '../scene/hats';
import { INK } from '../scene/props';
import { dither, makeCanvas, rect } from '../utils/draw';

const BONE = '#fdf3dc';
const BLUE = '#4d7be0';
const BLUE_LOW = '#3557b8';
const SUN = '#ffcf3f';

function oval(g, color, cx, cy, rx, ry = rx) {
  g.fillStyle = color;
  const h = Math.round(ry);
  for (let y = -h; y <= h; y++) {
    const k = 1 - (y / (ry + 0.4)) ** 2;
    if (k <= 0) continue;
    const half = Math.round(rx * Math.sqrt(k));
    g.fillRect(Math.round(cx) - half, Math.round(cy) + y, half * 2 + 1, 1);
  }
}

// A bent arm or leg from a over m to b.
function limb(g, a, m, b, w, edge, color) {
  const n = Math.max(6, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.9));
  for (const [c, r] of [[INK, w / 2 + edge], [color, w / 2]]) {
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const [p, q, s] = [(1 - k) ** 2, 2 * k * (1 - k), k * k];
      oval(g, c, a[0] * p + m[0] * q + b[0] * s, a[1] * p + m[1] * q + b[1] * s, r);
    }
  }
}

/* ---------- The hat, enlarged without turning into big blocks ---------- */
// Scale2x: doubles pixel art and rounds off its corners.
function twice(src) {
  const { width: w, height: h } = src;
  const from = new Uint32Array(src.getContext('2d').getImageData(0, 0, w, h).data.buffer);
  const [c, g] = makeCanvas(w * 2, h * 2);
  const image = g.createImageData(w * 2, h * 2);
  const to = new Uint32Array(image.data.buffer);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : from[y * w + x]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [p, up, right, left, down] = [at(x, y), at(x, y - 1), at(x + 1, y), at(x - 1, y), at(x, y + 1)];
      const i = y * 2 * w * 2 + x * 2;
      to[i] = left === up && left !== down && up !== right ? up : p;
      to[i + 1] = up === right && up !== left && right !== down ? right : p;
      to[i + w * 2] = down === left && down !== right && left !== up ? left : p;
      to[i + w * 2 + 1] = right === down && right !== up && down !== left ? right : p;
    }
  }
  g.putImageData(image, 0, 0);
  return c;
}

const HAT = { w: 72, h: 72, x: 36, y: 44 };
const hats = new Map();
function hatOf(world) {
  if (!hats.has(world)) {
    const [c, g] = makeCanvas(HAT.w, HAT.h);
    drawHat(g, world, HAT.x, HAT.y, 0, 1);
    hats.set(world, twice(twice(c)));
  }
  return hats.get(world);
}

const tops = new Map();
/** How far a hat reaches above the middle of the head, in head radiuses. */
export function hatTop(world) {
  if (!tops.has(world)) {
    const { width, height } = hatOf(world);
    const { data } = hatOf(world).getContext('2d').getImageData(0, 0, width, height);
    let first = 3;
    while (first < data.length && !data[first]) first += 4;
    const row = Math.floor(first / 4 / width) / (height / HAT.h);
    tops.set(world, Math.max(1.4, (HAT.y - row) / 9));
  }
  return tops.get(world);
}

/* ---------- Hands ---------- */
function palm(g, x, y, u, edge) {
  const tips = [-2.75, -2.05, -1.3, -0.55].map((a) => [x + Math.cos(a) * 4.5 * u, y + Math.sin(a) * 4.7 * u]);
  for (const [a, b] of tips) oval(g, INK, a, b, 1.45 * u + edge);
  oval(g, INK, x, y, 3.2 * u + edge);
  for (const [a, b] of tips) oval(g, BONE, a, b, 1.45 * u);
  oval(g, BONE, x, y, 3.2 * u);
  // Pressed flat against the glass
  for (const [a, b] of tips) oval(g, '#ffc4ae', a, b, 0.75 * u);
  oval(g, '#ffd9c4', x, y + 0.4 * u, 2 * u, 1.6 * u);
}

// A fat pixel stroke through a few points
function stroke(g, color, points, r) {
  for (let i = 1; i < points.length; i++) {
    const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
    const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay)));
    for (let k = 0; k <= n; k++) oval(g, color, ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, r);
  }
}

// "That way!"
function pointer(g, x, y, u, edge, dir) {
  const tip = [x + dir * 7 * u, y - 1.6 * u];
  stroke(g, INK, [[x, y - 0.8 * u], tip], 1.35 * u + edge);
  stroke(g, BONE, [[x, y - 0.8 * u], tip], 1.35 * u);
  oval(g, '#ffd9c4', tip[0], tip[1], 0.7 * u);
}

function fist(g, x, y, u, edge) {
  oval(g, INK, x, y, 4 * u + edge, 3.6 * u + edge);
  oval(g, BONE, x, y, 4 * u, 3.6 * u);
  oval(g, '#e6cfa6', x, y + 1.9 * u, 3.1 * u, 1.3 * u);
  for (const k of [-1.9, 0, 1.9]) rect(g, INK, x + k * u - edge / 2, y - 2.9 * u, edge, 2.3 * u);
  rect(g, INK, x - 2.6 * u, y + 0.3 * u, 4.6 * u, edge);
}

/* ---------- The whole hero ---------- */
/**
 * (x, y) is the middle of the head and R its radius, in canvas pixels.
 * pose: 'run' towards the player, 'fly' at the glass, 'cling' to it, 'fall' off it.
 * o: { side: which hand knocks, -1 or 1; knock: 0 pulled back, 1 on the glass; other: the same for the second hand, or
 *      null while it lies flat; flat: both hands do; shout: 0 to 1; face: 'worry' | 'hurt' | 'glad'; blink;
 *      look: [x, y] each -1 to 1; used: share of the time gone; heat: 0 to 1, how red and sweaty they are; tears;
 *      wipe: 0 to 1, how far the hand is through wiping the glass; point: a hand shows the way to the game;
 *      world: decides the hat; hat: how far it has popped up }
 * Returns where the hands are, measured from (x, y).
 */
export function drawBig(g, x, y, R, t, pose, o) {
  const u = R / 9;
  const edge = Math.max(1, Math.round(u * 0.5));
  const at = (a, b) => [x + a * u, y + b * u];
  const { side = 1, knock = 0, other = null, flat = false, shout = 0, face = 'worry', blink = false, look = [0, 0], used = 0.9, heat = 0, tears = false, wipe = null, point = false, world = null, hat = 0 } = o;
  const sway = pose === 'cling' ? Math.sin(t * 3.4) * 1.3 : pose === 'fall' ? Math.sin(t * 22) * 2 : 0;
  const step = Math.sin(t * 30);

  // Scarf
  const long = Math.round(15 * u);
  for (const [c, more] of [[INK, edge], ['#ff6259', 0]]) {
    for (let i = 0; i < long; i++) {
      const k = i / u;
      const wave = Math.sin(t * (pose === 'cling' ? 5 : 17) - k * 0.55) * Math.min(1.8, k / 4) * u;
      const drop = pose === 'cling' ? k * 0.5 * u : pose === 'fall' ? -k * 1.1 * u : k * -0.15 * u;
      rect(g, c === INK ? c : Math.floor(k / 2.4) % 2 ? '#c93d4b' : c, x - side * (4 * u + i), y + 9.6 * u + wave + drop - more, 1, 4 * u + more * 2);
    }
  }

  // Legs
  for (const s of [-1, 1]) {
    const foot = pose === 'run' ? [s * 3.6, 27 - Math.max(0, step * s) * 8] : pose === 'fly' ? [s * 6, 23] : [s * 3.6 + sway * 1.5, 27.5 + (s > 0 ? 0 : Math.sin(t * 6) * 0.8)];
    const knee = pose === 'run' ? [s * 4.6, 22 - Math.max(0, step * s) * 3] : pose === 'fly' ? [s * 8, 19] : [s * 4.4 + sway * 0.5, 23];
    limb(g, at(s * 2.8, 18.5), at(...knee), at(...foot), 3 * u, edge, BLUE_LOW);
    const [fx, fy] = at(foot[0] + s * 0.5, foot[1] + 0.6);
    oval(g, INK, fx, fy, 2.9 * u + edge, 1.9 * u + edge);
    oval(g, BONE, fx, fy, 2.9 * u, 1.9 * u);
    rect(g, '#d8b98a', fx - 2 * u, fy + 0.7 * u, 4 * u, edge);
  }

  // Body
  const bx = x + sway * 0.3 * u;
  oval(g, INK, bx, y + 14.6 * u, 6.2 * u + edge, 6 * u + edge);
  oval(g, BLUE_LOW, bx, y + 14.6 * u, 6.2 * u, 6 * u);
  oval(g, BLUE, bx - 0.6 * u, y + 13.8 * u, 5.2 * u, 4.8 * u);
  oval(g, INK, bx, y + 15.4 * u, 1.3 * u + edge);
  oval(g, SUN, bx, y + 15.4 * u, 1.3 * u);

  // Arms. The hands come last, because they are the closest thing to the glass.
  const hands = {};
  for (const s of [-1, 1]) {
    if (pose === 'run') hands[s] = [s * 9.5, 12 + step * s * 5];
    else if (pose === 'fly') hands[s] = [s * 12.5, -4];
    else if (pose === 'fall') hands[s] = [s * 12.5, -7 + Math.sin(t * 26 + s) * 2];
    else if (s === side && wipe !== null) hands[s] = [s * (5.5 + Math.cos(wipe * Math.PI * 4) * 6.5), 3 + Math.sin(wipe * Math.PI * 8) * 1.6];
    else if (s === side && point) hands[s] = [s * (12.5 + Math.sin(t * 14) * 0.8), -1];
    else {
      const hit = s === side ? (flat ? null : knock) : other;
      hands[s] = hit === null ? [s * 13.2, -3 + Math.sin(t * 2.2 + s) * 0.4] : [s * (12 + hit * 1.8), 1.5 - hit * 4];
    }
    limb(g, at(s * 5.4, 12), at(s * (pose === 'run' ? 11 : 14.5), pose === 'run' ? 13 : 10), at(...hands[s]), 2.8 * u, edge, BLUE);
  }

  // Scarf knot
  oval(g, INK, x, y + 9.4 * u, 6 * u + edge, 1.7 * u + edge);
  oval(g, '#ff6259', x, y + 9.4 * u, 6 * u, 1.7 * u);

  // Stopwatch head
  rect(g, INK, x - 1.4 * u - edge, y - 11 * u, 2.8 * u + edge * 2, 4 * u);
  rect(g, INK, x - 3 * u - edge, y - 13 * u - edge, 6 * u + edge * 2, 2.6 * u + edge * 2);
  rect(g, SUN, x - 3 * u, y - 13 * u, 6 * u, 2.6 * u);
  rect(g, '#fff4b8', x - 3 * u, y - 13 * u, 6 * u, edge);
  oval(g, INK, x + 6.9 * u, y - 7.6 * u, 1.7 * u + edge);
  oval(g, SUN, x + 6.9 * u, y - 7.6 * u, 1.7 * u);
  oval(g, INK, x, y, 9 * u + edge);
  oval(g, SUN, x, y, 9 * u);
  oval(g, '#d98a24', x + 0.5 * u, y + 0.7 * u, 7.7 * u);
  oval(g, ['#fff9e8', '#fff0dc', '#ffe4d0', '#ffd6c2', '#ffc8b4'][Math.min(4, Math.floor(heat * 5))], x, y, 7.1 * u);
  for (let i = 0; i < 4; i++) oval(g, '#fff4b8', x - (5.9 - i * 0.55) * u, y - (5.7 + i * 0.5) * u, 0.55 * u);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    oval(g, i % 3 ? '#d9c6a0' : '#a08c6c', x + Math.cos(a) * 6.2 * u, y + Math.sin(a) * 6.2 * u, (i % 3 ? 0.3 : 0.5) * u);
  }
  // Its hand really shows how much of the time is gone.
  const a = used * Math.PI * 2 - Math.PI / 2;
  for (let i = 0; i < 5.6 * u; i++) rect(g, '#e8483c', x + Math.cos(a) * i - edge / 2, y + Math.sin(a) * i - edge / 2, edge, edge);

  // Face
  for (const s of [-1, 1]) {
    const ex = x + s * 2.9 * u;
    const ey = y - 1.7 * u;
    const thick = 0.42 * u;
    oval(g, heat > 0.5 ? '#ff8f80' : '#ffb3a0', x + s * 5 * u, y + 2 * u, (1.5 + heat * 0.4) * u, (1 + heat * 0.3) * u);
    if (face === 'hurt') stroke(g, INK, [[ex + s * 1.7 * u, ey - 1.7 * u], [ex - s * 1.4 * u, ey + 0.2 * u], [ex + s * 1.7 * u, ey + 1.9 * u]], thick); // > <
    else if (face === 'glad') stroke(g, INK, [[ex - 1.9 * u, ey + 1.1 * u], [ex, ey - 1.5 * u], [ex + 1.9 * u, ey + 1.1 * u]], thick); // ^ ^
    else if (blink) stroke(g, INK, [[ex - 2 * u, ey], [ex, ey + 0.9 * u], [ex + 2 * u, ey]], thick);
    else {
      const pupil = (1.05 - heat * 0.25) * u; // smaller with fear
      oval(g, INK, ex, ey, 2.2 * u + edge * 0.7, 2.7 * u + edge * 0.7);
      oval(g, '#ffffff', ex, ey, 2.2 * u, 2.7 * u);
      oval(g, INK, ex + look[0] * 0.95 * u, ey + look[1] * 1.3 * u, pupil);
      oval(g, '#ffffff', ex + look[0] * 0.95 * u - 0.4 * u, ey + look[1] * 1.3 * u - 0.45 * u, 0.35 * u);
    }
    if (face !== 'glad') for (let i = 0; i <= 3.4 * u; i++) rect(g, INK, x + s * (1.4 * u + i), y - (6 + heat * 0.4) * u + i * 0.42, 1, Math.max(1, 0.85 * u));
    if (tears) {
      // Streams down both cheeks, with light running through them
      for (let i = 0; i < 6.2 * u; i++) {
        const wide = (0.9 + Math.sin(i / u - t * 16) * 0.2) * u;
        rect(g, (i / u - t * 11) % 2.4 > -0.7 ? '#e4f6ff' : '#8fd4ff', ex + s * 0.7 * u - wide / 2, ey + 2.5 * u + i, wide, 1);
      }
    }
  }
  if (shout > 0.05) {
    const open = (0.9 + shout * 1.6) * u;
    oval(g, INK, x, y + 3.7 * u, 2.5 * u + edge * 0.7, open + edge * 0.7);
    oval(g, '#8c1f35', x, y + 3.7 * u, 2.5 * u, open);
    oval(g, '#ff8fab', x, y + 3.7 * u + open * 0.55, 1.6 * u, open * 0.45);
    rect(g, '#ffffff', x - 1.5 * u, y + 3.7 * u - open + edge * 0.4, 3 * u, 0.7 * u);
  } else {
    // Chattering teeth
    const chatter = Math.floor(t * 18) % 2 ? 0.3 * u : 0;
    rect(g, INK, x - 2.5 * u - edge * 0.7, y + 2.8 * u - edge * 0.7, 5 * u + edge * 1.4, 1.9 * u + edge * 1.4 + chatter);
    rect(g, '#ffffff', x - 2.5 * u, y + 2.8 * u, 5 * u, 1.9 * u + chatter);
    rect(g, INK, x - 2.5 * u, y + 3.6 * u, 5 * u, Math.max(1, 0.3 * u + chatter));
    for (const k of [-1.3, 0, 1.3]) rect(g, INK, x + k * u, y + 2.8 * u, 1, 1.9 * u + chatter);
  }

  // Sweat rolls down the sides of the head
  if (heat > 0.1) {
    for (let i = 0; i < 2 + Math.round(heat * 3); i++) {
      const k = (t * (0.7 + heat * 0.8) + i * 0.37) % 1;
      const s = i % 2 ? 1 : -1;
      const [dx, dy] = [x + s * (7.6 + Math.sin(k * Math.PI) * 1.6) * u, y + (k * 12 - 5) * u];
      oval(g, INK, dx, dy, 0.75 * u + edge * 0.6, 1.05 * u + edge * 0.6);
      oval(g, '#8fe0ff', dx, dy, 0.75 * u, 1.05 * u);
    }
  }

  if (world) {
    g.imageSmoothingEnabled = false;
    g.drawImage(hatOf(world), Math.round(x - HAT.x * u), Math.round(y - (HAT.y + hat * 7) * u), Math.round(HAT.w * u), Math.round(HAT.h * u));
  }

  if (pose === 'cling' && wipe === null) {
    // Breath on the glass
    const fog = 0.5 + Math.sin(t * 4) * 0.5;
    g.fillStyle = dither(g, '#ffffff', 0.12 + fog * 0.2);
    g.beginPath();
    g.ellipse(x - side * 0.6 * u, y + 5.4 * u, (3 + fog) * u, (1.5 + fog * 0.7) * u, 0, 0, Math.PI * 2);
    g.fill();
  }

  for (const s of [-1, 1]) {
    const [hx, hy] = at(...hands[s]);
    const hit = s === side ? (flat || wipe !== null ? null : knock) : other;
    if (pose === 'cling' && s === side && point && wipe === null) pointer(g, hx, hy, u, edge, s);
    if (pose === 'run' || (pose === 'cling' && hit !== null)) fist(g, hx, hy, u * (pose === 'run' ? 0.85 : 0.86 + hit * 0.26), edge);
    else palm(g, hx, hy, u * (pose === 'fly' ? 1.2 : 1), edge);
  }
  return [-1, 1].map((s) => [hands[s][0] * u, hands[s][1] * u]);
}
