// Things that move in each world: creatures and machines behind the scenery, and the plants,
// rocks and crates that rush past in front of it.
import { disc, dither, makeCanvas, peak, rect, ridge } from '../utils/draw';
import { INK, STRIP, balloon, barrel, bob, cap, cone, crate, crystal, drift, fence, fern, flower, gear, hedgePawn, mod, rock, spread, sprite, tuft, urn } from './props';
import { LAND_FLOOD, LAND_FRONT } from './lands';
import { LAND_LIFE, feluccas } from './landlife';

const CAMEL = [
  '..................kkkk..',
  '.................kccwkk.',
  '....kkk....kkk...kcccck.',
  '...kccck.kkccck..kcckk..',
  '..kccccktttccccckkcck...',
  '.kcccccttytcccccccck....',
  '.kccccctttttcccccck.....',
  'kkccccccccccccccck......',
  'k.kddcccccccccddk.......',
  '...kdddddddddddk........',
];
const OWL = ['.k.....k.', 'knk...knk', 'knnnnnnnk', 'knyynyynk', 'knykykynk', 'knnnonnnk', 'knfnfnfnk', 'knnfnfnnk', '.knnnnnk.', '..ko.ok..'];
const ASTRO = ['...kkkkk...', '..klllllk..', '.kllssssk..', '.klsswssk..', '.kllssssk..', '..kllllkk..', '.kgkllllk..', '.kgklltlkk.', '.kgkllllklk', '..kkllllkk.', '...kllkllk.', '...klk.klk.', '...kggkkggk'];

function camels(g, e) {
  const body = sprite('camel', CAMEL);
  const lead = mod(e.t * 9 + 190, e.w + 260) - 60;
  for (let i = 0; i < 3; i++) {
    const x = Math.round(lead - i * 36);
    const y = e.G - 20;
    const step = Math.floor(e.t * 4 + i) % 2;
    for (const [lx, up] of [[4, step], [7, 1 - step], [12, 1 - step], [15, step]]) {
      rect(g, INK, x + lx - 1 + (up ? 1 : 0), y + 9, 3, 9 - up);
      rect(g, '#96613c', x + lx + (up ? 1 : 0), y + 9, 1, 8 - up);
    }
    g.drawImage(body, x, y + (step ? 0 : 1));
    if (i < 2) rect(g, INK, x - 13, y + 5, 14, 1);
  }
}

function dragon(g, e) {
  const span = e.w + 320;
  const hx = mod(e.t * 30, span) - 40;
  const hy = e.G * 0.42;
  const at = (i) => [Math.round(hx - i * 5), Math.round(hy + Math.sin(e.t * 2.6 - i * 0.42) * (5 + i * 0.12))];
  const flap = Math.sin(e.t * 7);
  const wing = (dark) => {
    const [x, y] = at(5);
    for (let i = 0; i < 24; i++) {
      const tip = Math.round(-flap * i * 0.85);
      const deep = Math.round((24 - i) * 0.55 * (i % 6 < 4 ? 1 : 0.7)) + 2;
      rect(g, INK, x - i * 0.7 - 1, y - 3 + tip - 1, 2, deep + 2);
      rect(g, dark ? '#8f3047' : i % 6 === 0 ? '#ffb08a' : '#e8575f', x - i * 0.7, y - 3 + tip, 1, deep);
    }
  };
  wing(true);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 21; i >= 1; i--) {
      const [x, y] = at(i);
      const r = i < 6 ? 3 + (i > 2 ? 1 : 0) : Math.max(1, Math.round(5 - i * 0.2));
      if (!pass) disc(g, INK, x, y, r + 1);
      else {
        disc(g, '#3fa56c', x, y, r);
        if (r > 2) rect(g, '#d8e88a', x - 1, y + r - 1, 3, 2);
        if (i % 2 && r > 1) { rect(g, INK, x - 1, y - r - 3, 3, 3); rect(g, '#ffcf3f', x, y - r - 2, 1, 2); }
      }
    }
  }
  const [tx, ty] = at(22);
  peak(g, '#e8575f', '#b03b50', tx - 1, ty + 4, 8, 4);
  const [x, y] = at(0);
  rect(g, INK, x - 4, y - 6, 13, 11); rect(g, INK, x + 8, y - 3, 7, 8);
  rect(g, '#4cbc7c', x - 3, y - 5, 11, 9); rect(g, '#4cbc7c', x + 7, y - 2, 7, 4); rect(g, '#d8e88a', x + 2, y + 3, 11, 1);
  rect(g, '#fdf3dc', x + 2, y - 4, 3, 3); rect(g, INK, x + 4, y - 3, 1, 2); rect(g, INK, x + 12, y - 1, 1, 1);
  rect(g, '#ffcf3f', x - 3, y - 9, 2, 4); rect(g, '#ffcf3f', x + 1, y - 9, 2, 4);
  const puff = mod(e.t, 6.5);
  if (puff < 1.3) {
    for (let i = 0; i < 9; i++) {
      const k = puff * 1.5 - i * 0.13;
      if (k < 0 || k > 1) continue;
      disc(g, k < 0.3 ? '#fff6c8' : k < 0.6 ? '#ffcf3f' : '#ff7a3c', x + 17 + k * 34, y + 2 + Math.sin(i * 2 + e.t * 9) * k * 5, Math.round(1 + k * 4));
    }
  }
  wing(false);
}

function whale(g, e) {
  const k = mod(e.t, 11) / 4.6;
  if (k > 1) return;
  const sea = e.G - 25;
  const x = Math.round(e.w * (0.3 + 0.4 * mod(Math.floor(e.t / 11) * 0.618, 1)) + k * 46);
  const up = Math.sin(k * Math.PI) * 13;
  g.save();
  g.beginPath(); g.rect(0, 0, e.w, sea); g.clip();
  for (let i = -20; i <= 20; i++) {
    const hump = Math.sqrt(Math.max(0, 1 - (i / 21) ** 2)) * 13;
    const y = Math.round(sea + 11 - up - hump + (i < -8 ? (-i - 8) * 0.5 : 0));
    rect(g, INK, x + i, y - 1, 1, 30); rect(g, i > 4 && hump < 11 ? '#6f9fe0' : '#3f6cc0', x + i, y, 1, 30);
  }
  rect(g, '#fdf3dc', x + 12, sea + 4 - up, 2, 2);
  const ty = Math.round(sea + 3 - up * 1.3 + (1 - k) * 7);
  rect(g, INK, x - 31, ty - 6, 5, 9); rect(g, '#3f6cc0', x - 30, ty - 5, 3, 8); rect(g, INK, x - 37, ty - 9, 8, 5); rect(g, '#5d8ad8', x - 36, ty - 8, 6, 3); rect(g, INK, x - 28, ty - 9, 8, 5); rect(g, '#5d8ad8', x - 27, ty - 8, 6, 3);
  if (k > 0.2 && k < 0.75) {
    for (let i = 0; i < 16; i++) {
      const p = mod(e.t * 1.6 + i / 16, 1);
      rect(g, i % 3 ? '#dff6ff' : '#ffffff', x + 4 + (i % 2 ? 1 : -1) * p * 9, sea - 4 - up - Math.sin(p * Math.PI) * 17, 2, 2);
    }
  }
  g.restore();
  for (let i = 0; i < 7; i++) rect(g, '#e8fbff', x - 34 + i * 10 + (Math.floor(e.t * 4) % 2) * 2, sea + (i % 2), 6, 1);
}

function airship(g, x, y, [a, b, c], t) {
  for (let i = -30; i <= 30; i++) {
    const h = Math.round(Math.sqrt(Math.max(0, 1 - (i / 31) ** 2)) * 10);
    rect(g, INK, x + i, y - h - 1, 1, h * 2 + 3);
    rect(g, a, x + i, y - h, 1, h); rect(g, b, x + i, y, 1, h + 1);
    if (mod(i, 12) < 1) rect(g, c, x + i, y - h, 1, h * 2 + 1);
    rect(g, c, x + i, y - 1, 1, 2);
  }
  rect(g, INK, x - 40, y - 11, 14, 8); rect(g, c, x - 39, y - 10, 11, 6); rect(g, INK, x - 40, y + 4, 14, 8); rect(g, c, x - 39, y + 5, 11, 6); rect(g, INK, x - 38, y - 2, 11, 5); rect(g, c, x - 37, y - 1, 9, 3);
  rect(g, INK, x - 9, y + 11, 20, 7); rect(g, '#8a5a3c', x - 8, y + 12, 18, 5);
  for (let i = 0; i < 4; i++) rect(g, '#fff0b0', x - 6 + i * 4, y + 13, 2, 2);
  const spin = Math.floor(t * 14) % 2;
  rect(g, '#fdf3dc', x - 12, y + 12 - (spin ? 2 : 0), 1, spin ? 8 : 4);
}

function saucer(g, e, x, y, beam) {
  if (beam) {
    g.fillStyle = dither(g, '#b8ffd9', 0.4);
    const len = Math.round(e.G - y - 4);
    for (let i = 0; i < len; i++) g.fillRect(x - 4 - Math.round(i * 0.22), y + 5 + i, 9 + Math.round(i * 0.44), 1);
  }
  disc(g, INK, x, y - 3, 7); disc(g, '#8fe8ff', x, y - 3, 6); rect(g, '#ffffff', x - 3, y - 7, 2, 2); rect(g, '#4fd17a', x - 1, y - 5, 4, 4);
  rect(g, INK, x - 15, y - 1, 31, 7); rect(g, INK, x - 11, y - 2, 23, 10); rect(g, '#c4cbe0', x - 14, y, 29, 4); rect(g, '#7a83a6', x - 10, y + 4, 21, 2); rect(g, '#eef2fb', x - 12, y, 25, 1);
  for (let i = 0; i < 5; i++) rect(g, Math.floor(e.t * 5 + i) % 5 === 0 ? '#ffffff' : ['#ff6259', '#ffcf3f', '#4fd17a'][i % 3], x - 11 + i * 5, y + 2, 2, 2);
}

function searchlights(g, e) {
  [[70, 0.5, 0], [300, 0.42, 2], [520, 0.47, 4]].forEach(([sx, v, p]) => {
    const x = e.onStrip(sx, 0.2, 200);
    const a = -Math.PI / 2 + Math.sin(e.t * v + p) * 0.6;
    for (let i = 0; i < e.G * 1.1; i += 1) {
      const y = Math.round(e.G - i);
      if (y < 0) break;
      const cx = x + i / Math.tan(-a);
      const w = 2 + i * 0.09;
      g.fillStyle = dither(g, '#ffe9b0', 0.34 * (1 - i / (e.G * 1.3)));
      g.fillRect(Math.round(cx - w), y, Math.round(w * 2), 1);
    }
  });
}

function rocket(g, e) {
  const k = mod(e.t, 15) / 6;
  if (k > 1.25) return;
  const x = Math.round(e.w * (0.18 + 0.64 * mod(Math.floor(e.t / 15) * 0.382 + 0.3, 1)));
  const y = Math.round(e.G - 10 - k * k * (e.G + 40));
  for (let i = 0; i < 26; i++) {
    const py = y + 20 + i * 6;
    if (py > e.G) break;
    disc(g, i < 3 ? '#ffe0a0' : i % 2 ? '#ffffff' : '#dbe6f6', x + Math.sin(i * 2.1) * (1 + i * 0.16), py, Math.round(2 + i * 0.22));
  }
  rect(g, INK, x - 5, y, 11, 18); peak(g, '#ff6259', '#c93d4b', x + 0.5, y + 1, 8, 5); rect(g, '#fdf3dc', x - 4, y + 1, 9, 16); rect(g, '#c9d3e8', x + 2, y + 1, 3, 16);
  disc(g, INK, x, y + 6, 2); rect(g, '#58c7f3', x - 1, y + 5, 3, 3); rect(g, INK, x - 9, y + 11, 5, 9); rect(g, '#ff6259', x - 8, y + 12, 3, 7); rect(g, INK, x + 5, y + 11, 5, 9); rect(g, '#ff6259', x + 6, y + 12, 3, 7);
  const f = Math.floor(e.t * 16) % 2;
  rect(g, '#ff8a3c', x - 3, y + 18, 7, 7 + f * 3); rect(g, '#ffe27a', x - 1, y + 18, 3, 5 + f * 3);
}

function eyes(g, e) {
  for (let i = 0; i < 9; i++) {
    const beat = mod(e.t * 0.35 + i * 0.37, 1);
    if (beat > 0.72 || (beat > 0.3 && beat < 0.33)) continue;
    const x = e.onStrip(30 + i * 71, 0.26);
    const y = e.G - 14 - ((i * 13) % 24);
    const look = Math.sin(e.t * 0.8 + i) > 0 ? 1 : 0;
    for (const dx of [0, 6]) { rect(g, '#ffe27a', x + dx, y, 3, 3); rect(g, INK, x + dx + look, y + 1, 2, 2); }
  }
}

function owl(g, e) {
  const x = e.onStrip(22 + 2 * 70 + 4, 0.5);
  const y = e.G - 36;
  g.drawImage(sprite('owl', OWL), x, y);
  if (mod(e.t, 3.7) < 0.18) rect(g, '#8a5a3c', x + 2, y + 3, 5, 2);
}

function astronaut(g, e) {
  const x = Math.round(mod(e.t * 9, e.w + 120)) - 30;
  const hop = Math.abs(Math.sin(e.t * 1.2));
  const y = Math.round(e.G - 13 - hop * 20);
  rect(g, 'rgba(20,32,60,0.3)', x + 2, e.G - 1, 8, 1);
  g.drawImage(sprite('astro', ASTRO), x, y);
}

function ringPlanet(g, e) {
  const x = Math.round(e.w * 0.83);
  const y = Math.round(e.G * 0.27);
  const ring = (front) => {
    for (let i = -34; i <= 34; i++) {
      const s = Math.sqrt(Math.max(0, 1 - (i / 34.5) ** 2)) * 7;
      const yy = y + (front ? s : -s) - i * 0.22;
      rect(g, '#8a6fc0', x + i, yy - 1, 1, 3); rect(g, '#ffd9a0', x + i, yy, 1, 1);
    }
  };
  ring(false);
  for (let j = -18; j <= 18; j++) {
    const half = Math.floor(Math.sqrt(18 * 18 - j * j + 12));
    rect(g, ['#ff9d6c', '#f2806a', '#ffb880', '#e06a72'][mod(Math.floor((j + 40) / 4), 4)], x - half, y + j, half * 2 + 1, 1);
    const from = Math.round(half * 0.25 + j * 0.3);
    if (from < half) { g.fillStyle = dither(g, '#5a2f6c', 0.5); g.fillRect(x + from, y + j, half - from + 1, 1); }
    const deep = Math.round(half * 0.62 + j * 0.2);
    if (deep < half) rect(g, '#5a2f6c', x + deep, y + j, half - deep + 1, 1);
  }
  ring(true);
}

function flashes(g, e) {
  const tick = Math.floor(e.t * 9);
  for (let i = 0; i < 4; i++) {
    const n = mod(Math.sin((tick + i * 31) * 12.9898) * 43758.5453, 1);
    const x = e.onStrip(15 + n * 600, 0.28);
    const y = e.G - 14 - mod(n * 977, 1) * 34;
    rect(g, '#ffffff', x - 2, y, 5, 1); rect(g, '#ffffff', x, y - 2, 1, 5); rect(g, '#ffffff', x - 1, y - 1, 3, 3);
  }
}

// `sky` goes behind every layer, `far` in front of the first, `mid` behind the last, `near` in front of them all.
export const LIFE = {
  ...LAND_LIFE,
  ancient: { mid: feluccas, near: camels },
  medieval: { sky: dragon },
  sail: {
    mid: whale,
    sky: (g, e) => balloon(g, drift(e, 4, 30, 60), Math.round(e.G * 0.3) + bob(e), ['#ff6259', '#fdf3dc', '#ffcf3f']),
  },
  steam: { sky: (g, e) => airship(g, drift(e, 9, 60, 90), Math.round(e.G * 0.24) + bob(e), ['#e8b06a', '#b87848', '#8a4a44'], e.t) },
  neon: { mid: searchlights, sky: (g, e) => saucer(g, e, Math.round(e.w * (0.5 + Math.sin(e.t * 0.23) * 0.36)), Math.round(e.G * 0.32) + bob(e), mod(e.t, 9) < 2.4) },
  now: { sky: (g, e) => { rocket(g, e); balloon(g, drift(e, 5, 30, 200), Math.round(e.G * 0.26) + bob(e, 2), ['#58c7f3', '#fdf3dc', '#ff8fab', '#fdf3dc']); } },
  grove: { mid: eyes, near: owl },
  kingdom: {
    sky: (g, e) => {
      balloon(g, drift(e, 5, 30, 40), Math.round(e.G * 0.24) + bob(e), ['#fdf3dc', '#4a3a72'], true);
      balloon(g, drift(e, 3.4, 30, 250), Math.round(e.G * 0.4) + bob(e, 2), ['#ffcf3f', '#a03a64'], true);
    },
  },
  canyon: { sky: (g, e) => balloon(g, drift(e, 4.5, 30, 120), Math.round(e.G * 0.25) + bob(e), ['#ff6259', '#ffcf3f', '#58c7f3']) },
  moon: { sky: ringPlanet, near: astronaut, mid: (g, e) => saucer(g, e, drift(e, 21, 260), Math.round(e.G * 0.5) + bob(e), false) },
  finish: { mid: flashes, sky: (g, e) => airship(g, drift(e, 10, 60, 140), Math.round(e.G * 0.2) + bob(e), ['#fdf3dc', '#c9d3e8', '#ff6259'], e.t) },
};

/* ---------- foreground ---------- */
const HEIGHT = 34;
// `g` holds what stands still, `p` the plants that sway in the wind.
const FRONT = {
  ancient: (g, H, p) => { ridge(g, '#a8733f', STRIP, H, 5, 4, 211); spread(6, 3, (x, i) => (i % 2 ? urn(g, x, H - 2) : rock(g, x, H, 30, 13, ['#d9a868', '#b98448', '#8a5a34']))); spread(9, 9, (x) => tuft(p, x, H, 15, '#7a7a3c', '#a8a04c')); },
  medieval: (g, H, p) => { ridge(g, '#2f6a3c', STRIP, H, 4, 3, 212); spread(3, 5, (x) => fence(g, x, H, 6, '#8a6248', '#5c4034')); spread(16, 2, (x) => tuft(p, x, H, 12, '#2f6a3c', '#5fa24c')); spread(12, 11, (x, i) => flower(p, x, H, 12 + (i % 3) * 3, ['#ff8fab', '#fdf3dc', '#58c7f3'][i % 3])); },
  sail: (g, H) => { rect(g, '#6b4a3a', 0, H - 3, STRIP, 3); spread(5, 4, (x, i) => { crate(g, x, H - 2, 18); if (i % 2) crate(g, x + 4, H - 20, 12); }); spread(6, 13, (x) => barrel(g, x + 24, H - 2)); },
  steam: (g, H) => { rect(g, '#3a2c36', 0, H - 4, STRIP, 4); spread(6, 6, (x, i) => gear(g, x, H - 6, 9 + (i % 3) * 3, '#5a4450', '#8a6a54')); spread(5, 15, (x) => crate(g, x + 20, H - 3, 15)); },
  neon: (g, H) => { rect(g, '#1a1c3c', 0, H - 3, STRIP, 3); spread(6, 5, (x, i) => { if (i % 2) { rect(g, '#1a1c3c', x, H - 26, 3, 26); rect(g, '#ffcf3f', x - 3, H - 31, 9, 7); rect(g, '#1a1c3c', x - 1, H - 29, 5, 3); } else { rect(g, '#8f2f48', x - 5, H - 15, 11, 15); rect(g, '#ff6259', x - 4, H - 15, 6, 14); rect(g, '#ff6259', x - 7, H - 10, 15, 4); rect(g, '#ff8f7a', x - 3, H - 18, 7, 3); } }); },
  now: (g, H, p) => { spread(9, 4, (x) => { disc(g, '#2c7a62', x, H - 2, 11); disc(g, '#4fb57c', x - 3, H - 5, 7); rect(g, '#8fe08a', x - 6, H - 11, 3, 2); }); spread(12, 9, (x, i) => flower(p, x, H, 13 + (i % 3) * 3, ['#ff8fab', '#ffffff', '#ffcf3f'][i % 3])); },
  grove: (g, H, p) => { ridge(g, '#12403e', STRIP, H, 5, 3, 213); spread(10, 3, (x) => fern(p, x, H, 19, '#1d5a4c', '#2f8263')); spread(6, 14, (x, i) => cap(g, x, H, 8 + (i % 3) * 2, '#5ee6c8', '#e8fff4')); },
  kingdom: (g, H) => { ridge(g, '#2f5a4c', STRIP, H, 5, 2, 214); spread(7, 5, (x) => hedgePawn(g, x, H - 3)); },
  canyon: (g, H, p) => { spread(8, 3, (x, i) => rock(g, x, H, 26 + (i % 3) * 9, 10 + (i % 4) * 3, ['#d9774a', '#a84f40', '#7a3638'])); spread(10, 12, (x) => tuft(p, x, H, 13, '#7a6a3c', '#c4a04c')); },
  moon: (g, H) => { spread(8, 4, (x, i) => rock(g, x, H, 24 + (i % 3) * 8, 9 + (i % 3) * 3, ['#c4cbe0', '#8a94b4', '#5a6694'])); spread(5, 14, (x, i) => crystal(g, x, H, 20 + (i % 2) * 6, i % 2 ? '#5ee6e0' : '#c79bf2', i % 2 ? '#2f9ab0' : '#7a5fc0', '#ffffff')); },
  finish: (g, H) => { spread(9, 4, (x) => cone(g, x, H)); },
  ...LAND_FRONT,
};

export function paintFront(id) {
  const [still, g] = makeCanvas(STRIP, HEIGHT);
  const [plants, p] = makeCanvas(STRIP, HEIGHT);
  FRONT[id]?.(g, HEIGHT, p);
  return { still, plants };
}

/* ---------- the rising flood ---------- */
// What comes up from below when the clock runs down: [crest, surface, body, deep]
export const FLOOD = {
  ...LAND_FLOOD,
  ancient: ['#fff1b8', '#f2c878', '#d9a04c', '#b07434'],
  medieval: ['#d8ff9a', '#8fd45c', '#4f9a48', '#2f6a42'],
  sail: ['#ffffff', '#8fe0f0', '#2f9ad0', '#1f6aa8'],
  steam: ['#fff0a0', '#ffb03c', '#f0602c', '#a82f34'],
  neon: ['#ffffff', '#ff8fd0', '#d0409c', '#7a2a84'],
  now: ['#ffffff', '#a8ecf4', '#3fb0dc', '#2a78b8'],
  grove: ['#e8ffd0', '#a86fe0', '#6f3fae', '#452a78'],
  kingdom: ['#fff0a0', '#ff9a4c', '#e8483c', '#94284c'],
  canyon: ['#fff0a0', '#ffb03c', '#f0602c', '#a82f34'],
  moon: ['#e8ffd0', '#8ff0a0', '#3fb07c', '#1f6f68'],
  finish: ['#ffffff', '#8fe0f0', '#2f9ad0', '#1f6aa8'],
};
