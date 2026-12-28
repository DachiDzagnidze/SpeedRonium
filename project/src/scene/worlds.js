// Every landscape in the game. A world is a palette plus a few parallax layers that
// are painted once into strips STRIP pixels wide, then scrolled by the engine.
import { disc, peak, rect, ridge } from '../utils/draw';
import { STRIP, cactus, castle, checkHill, chimney, clockTower, cottage, crater, duomo, factory, floodlight, mesa, mushroom, palm, pine, pyramid, runeStone, ship, sign, skyscraper, stand, statue, temple, townhouse, windmill } from './props';
import { LANDS } from './lands';

// `wide` is the share of the timeline an era gets. Recent eras are short but packed with events.
export const ERAS = [
  { id: 'ancient', from: 1, name: 'Ancient world', wide: 0.9 },
  { id: 'rome', from: 117, name: 'Roman Empire', wide: 1.1 },
  { id: 'silk', from: 476, name: 'Silk Road', wide: 1 },
  { id: 'viking', from: 793, name: 'Viking Age', wide: 1 },
  { id: 'medieval', from: 1066, name: 'Middle Ages', wide: 1.1 },
  { id: 'sail', from: 1400, name: 'Age of Sail', wide: 1.1 },
  { id: 'edo', from: 1603, name: 'Samurai Age', wide: 1 },
  { id: 'steam', from: 1760, name: 'Steam Age', wide: 1 },
  { id: 'canyon', from: 1848, name: 'Wild West', wide: 0.9 },
  { id: 'belle', from: 1889, name: 'Belle Époque', wide: 0.9 },
  { id: 'neon', from: 1914, name: 'Jazz Age', wide: 1.2 },
  { id: 'space', from: 1945, name: 'Space Age', wide: 1.3 },
  { id: 'arcade', from: 1980, name: 'Arcade Age', wide: 1 },
  { id: 'now', from: 1995, name: 'Internet Age', wide: 1.3 },
];

export function eraForYear(year) {
  const y = Number(year) || 1;
  let era = ERAS[0];
  for (const e of ERAS) if (y >= e.from) era = e;
  return era;
}

/* ---------- worlds ---------- */

export const WORLDS = {
  ...LANDS,
  ancient: {
    sky: ['#2c8fae', '#4fb0b8', '#86cdbb', '#c8e0b0', '#f8dc9a', '#fbbf7a'],
    orb: { x: 0.78, y: 0.3, r: 11, color: '#fff6c8', halo: '#ffe890' },
    cloud: ['#fff8e2', '#f3d9b0'],
    ground: { top: '#f7d489', body: '#e0ae62', deep: '#c58e4c', speck: '#a97238', road: '#edc67c' },
    ambient: 'dust',
    birds: true,
    view: 250,
    water: { after: 1, y: 18, h: 18, tint: '#2f8f9c', shine: '#fff0b8' },
    layers: [
      [0.12, (g, G) => ridge(g, '#e9b878', STRIP, G - 16, 16, 11, 11)],
      [0.25, (g, G) => {
        ridge(g, '#dca863', STRIP, G - 17, 3, 2, 13);
        pyramid(g, 90, G - 18, 62); pyramid(g, 168, G - 18, 42); pyramid(g, 340, G - 18, 74); pyramid(g, 432, G - 18, 38); pyramid(g, 560, G - 18, 56);
        for (const x of [20, 34, 232, 246, 478, 494]) palm(g, x, G - 17, 17 + (x % 6));
      }],
      [0.5, (g, G) => {
        ridge(g, '#dfa95f', STRIP, G, 3, 2, 12);
        temple(g, 30, G, 52); palm(g, 104, G, 30); palm(g, 116, G, 22); temple(g, 250, G, 66); palm(g, 236, G, 26);
        palm(g, 370, G, 33); palm(g, 384, G, 25); temple(g, 470, G, 45); palm(g, 545, G, 28); palm(g, 610, G, 32);
      }],
    ],
  },
  medieval: {
    sky: ['#3a4f8f', '#5a78b0', '#86a4c6', '#b4cbd2', '#e2e2c4', '#f8dcae'],
    orb: { x: 0.24, y: 0.34, r: 10, color: '#fff3d0', halo: '#f8e2b4' },
    cloud: ['#f6f4ea', '#c3cede'],
    view: 40,
    mist: '#e8f0e4',
    ground: { top: '#8fcf5e', body: '#5fa24c', deep: '#477f43', speck: '#3a6a3c', road: '#c4a06a' },
    ambient: 'leaves',
    birds: true,
    layers: [
      [0.1, (g, G) => {
        for (const [x, h] of [[60, 70], [150, 92], [255, 66], [350, 84], [450, 100], [560, 74]]) {
          peak(g, '#8197bd', '#667ca8', x, G, h, h * 0.95);
          peak(g, '#f4f8ff', '#c2d1e8', x, G - h + h * 0.28, h * 0.28, h * 0.27);
        }
      }],
      [0.24, (g, G) => {
        ridge(g, '#7aa67a', STRIP, G, 16, 8, 21);
        castle(g, 60, G - 6); castle(g, 380, G - 8, ['#c7b79a', '#988a7c', ['#4f7fc0', '#355a96']]);
      }],
      [0.5, (g, G) => {
        ridge(g, '#5f9a56', STRIP, G, 6, 4, 22);
        for (const x of [14, 28, 178, 194, 212, 330, 344, 500, 514, 530, 620]) pine(g, x, G, 24 + (x % 13), '#3c7f55', '#2a5f49');
        cottage(g, 230, G); cottage(g, 254, G, '#a8744a'); windmill(g, 300, G); cottage(g, 560, G); windmill(g, 596, G);
      }],
    ],
  },
  sail: {
    sky: ['#1f6fb2', '#3a93cc', '#6fbadb', '#a8d8de', '#dcebd2', '#ffe3b4'],
    orb: { x: 0.7, y: 0.26, r: 10, color: '#fffbe4', halo: '#ffeeb4' },
    cloud: ['#ffffff', '#c6def0'],
    view: 420,
    water: { after: 0, y: 26, h: 26, tint: '#2a82b4', shine: '#dff6ff' },
    ground: { top: '#e8d3a8', body: '#cba97a', deep: '#a9855e', speck: '#8a6848', road: '#dcc092' },
    ambient: 'petals',
    birds: true,
    layers: [
      [0.08, (g, G) => {
        ridge(g, '#6fa8a0', STRIP, G - 26, 8, 11, 31);
        ridge(g, '#4f8f8c', STRIP, G - 26, 3, 4, 32);
      }],
      [0.16, (g, G) => { ship(g, 70, G - 14); ship(g, 250, G - 18); ship(g, 420, G - 12); ship(g, 560, G - 17); }],
      [0.42, (g, G) => {
        const walls = ['#f3d9a8', '#f0b890', '#e8e0cc', '#f5c98a', '#d9a48c'];
        const roofs = ['#d9694a', '#b8523f', '#c97a45'];
        const row = (x0, n) => { let x = x0; for (let i = 0; i < n; i++) { const w = 17 + ((i * 5) % 9); townhouse(g, x, G, w, 22 + ((i * 11 + x0) % 17), walls[(i + x0) % 5], roofs[(i + x0) % 3]); x += w; } };
        row(4, 4); duomo(g, 106, G); row(194, 3); row(330, 5); duomo(g, 460, G); row(546, 3);
      }],
    ],
  },
  steam: {
    sky: ['#4a3a5c', '#74506a', '#a56a6c', '#d08a68', '#f0b070', '#ffd394'],
    orb: { x: 0.6, y: 0.5, r: 13, color: '#ffe9b0', halo: '#ffc87c' },
    cloud: ['#c79a90', '#93707c'],
    view: 150,
    ground: { top: '#a58a74', body: '#7a6560', deep: '#5e4c50', speck: '#463840', road: '#8d7668' },
    ambient: 'embers',
    smoke: [[0.28, 78, 66], [0.28, 104, 54], [0.28, 338, 72], [0.28, 366, 58], [0.28, 560, 64]],
    train: true,
    layers: [
      [0.12, (g, G) => {
        ridge(g, '#a87470', STRIP, G, 18, 8, 41);
        for (let x = 10; x < STRIP; x += 34) { rect(g, '#9a6670', x, G - 28 - (x % 23), 20, 40); rect(g, '#9a6670', x + 4, G - 42 - (x % 23), 4, 16); }
      }],
      [0.28, (g, G) => {
        chimney(g, 78, G, 66); chimney(g, 104, G, 54); factory(g, 50, G, 84);
        clockTower(g, 190, G);
        chimney(g, 338, G, 72); chimney(g, 366, G, 58); factory(g, 310, G, 96); clockTower(g, 460, G); chimney(g, 560, G, 64); factory(g, 536, G, 72);
      }],
      [0.5, (g, G) => {
        for (const x of [0, 152, 250, 420, 500, 612]) {
          townhouse(g, x, G, 22, 24 + (x % 11), '#8f5a52', '#5a4050');
          rect(g, '#2f2838', x + 34, G - 24, 2, 24); rect(g, '#ffdf8a', x + 32, G - 29, 6, 5); rect(g, '#2f2838', x + 32, G - 30, 6, 1);
        }
      }],
    ],
  },
  neon: {
    sky: ['#101a44', '#1c2c66', '#333f8a', '#5a4f9c', '#94609e', '#dd7f92'],
    stars: 60,
    orb: { x: 0.8, y: 0.2, r: 9, color: '#fdf3dc', halo: '#6f78c4', moon: true },
    cloud: ['#7d6db0', '#54509a'],
    view: 30,
    ground: { top: '#6a6d96', body: '#3f4270', deep: '#2e305a', speck: '#22244a', road: '#2a2c50', dash: '#ffcf3f' },
    ambient: 'none',
    plane: true,
    layers: [
      [0.12, (g, G, r) => {
        for (let x = 0; x < STRIP; x += 22) skyscraper(g, x, G, 20, 34 + ((x * 13) % 47), '#4a4a92', '#3e3f82', '#8a78c0', r);
      }],
      [0.28, (g, G, r) => {
        [[16, 24, 62, 'tank'], [46, 30, 92, 'deco'], [84, 22, 54, ''], [120, 26, 74, 'tank'], [176, 32, 104, 'deco'], [216, 24, 60, ''], [280, 28, 82, 'tank'], [318, 30, 98, 'deco'], [360, 24, 58, ''], [410, 26, 78, 'tank'], [450, 32, 108, 'deco'], [494, 24, 64, ''], [540, 28, 86, 'tank'], [586, 30, 94, 'deco']]
          .forEach(([x, w, h, t]) => skyscraper(g, x, G, w, h, '#2f3270', '#23255a', '#ffc45c', r, t));
      }],
      [0.5, (g, G) => {
        for (const [x, c] of [[24, '#ff6f91'], [150, '#5ee6e0'], [262, '#ffcf3f'], [392, '#ff6f91'], [520, '#5ee6e0']]) {
          rect(g, '#1f1f4c', x, G - 20, 46, 20); rect(g, '#2b2b62', x, G - 21, 46, 2);
          rect(g, '#ffdf8a', x + 5, G - 12, 14, 8); rect(g, '#ffdf8a', x + 24, G - 12, 8, 12); rect(g, c, x + 2, G - 15, 42, 2);
          sign(g, x + 12, G - 33, c, [[4, 3, 3, 5], [9, 3, 3, 2], [9, 6, 3, 2], [14, 3, 4, 1], [14, 5, 4, 1], [14, 7, 4, 1]]);
        }
      }],
    ],
  },
  now: {
    sky: ['#3f5fd0', '#5c8cec', '#86b8f4', '#b6daf2', '#ffe0d0', '#ffc2b0'],
    orb: { x: 0.3, y: 0.38, r: 12, color: '#fffdf0', halo: '#ffe9c8' },
    cloud: ['#ffffff', '#cddcf8'],
    view: 60,
    ground: { top: '#8fe08a', body: '#4fb57c', deep: '#3a9470', speck: '#2c7a62', road: '#c9d6e4', dash: '#ffffff' },
    ambient: 'petals',
    drone: true,
    turbines: [[0.2, 150, 64], [0.2, 176, 48], [0.2, 404, 70], [0.2, 432, 52], [0.2, 600, 58]],
    layers: [
      [0.1, (g, G) => { ridge(g, '#9cc4e4', STRIP, G, 34, 14, 61); ridge(g, '#84b8c8', STRIP, G, 20, 8, 62); }],
      [0.28, (g, G, r) => {
        [[20, 26, 78, 'slant'], [52, 22, 58, ''], [82, 28, 96, 'slant'], [200, 24, 70, ''], [230, 30, 104, 'slant'], [268, 22, 62, ''], [330, 28, 86, 'slant'], [470, 26, 74, ''], [502, 30, 100, 'slant'], [540, 24, 66, '']]
          .forEach(([x, w, h, t], i) => skyscraper(g, x, G, w, h, i % 2 ? '#e8f2fb' : '#6fb4e2', i % 2 ? '#b4cde2' : '#4a8cc4', i % 2 ? '#7fb8e0' : '#c2e8fa', r, t));
      }],
      [0.5, (g, G) => {
        for (const x of [8, 40, 128, 160, 300, 316, 380, 450, 590, 624]) {
          rect(g, '#7a5a44', x + 5, G - 8, 2, 8); disc(g, '#3f9e6e', x + 6, G - 14, 8); disc(g, '#6cc983', x + 4, G - 16, 5);
        }
      }],
    ],
  },

  // Wordle: a night grove of carved letter stones.
  grove: {
    sky: ['#0e2a47', '#12405a', '#1a5c6a', '#2c7c78', '#58a084', '#a3c88e'],
    stars: 70,
    orb: { x: 0.8, y: 0.26, r: 15, color: '#f4ffd8', halo: '#4a9484', moon: true },
    cloud: ['#4d8c8c', '#2f6c78'],
    view: 0,
    mist: '#7cc8b0',
    ground: { top: '#5fc07a', body: '#2f8263', deep: '#236652', speck: '#1b5046', road: '#3f9a6c' },
    ambient: 'fireflies',
    layers: [
      [0.1, (g, G) => { for (let x = 6; x < STRIP; x += 15) pine(g, x, G, 58 + ((x * 7) % 34), '#2b7274', '#246468', '#1d5458'); }],
      [0.26, (g, G) => { for (let x = 0; x < STRIP; x += 23) pine(g, x, G, 48 + ((x * 11) % 36), '#1f6460', '#174f54', '#123e46'); }],
      [0.5, (g, G) => {
        ridge(g, '#2a7a5c', STRIP, G, 6, 4, 71);
        [...'WORDAWORD'].forEach((l, i) => runeStone(g, 22 + i * 70, G, l));
        for (const x of [8, 66, 138, 206, 278, 350, 414, 490, 560, 628]) mushroom(g, x, G, 5 + (x % 4));
        for (const x of [54, 194, 336, 476]) pine(g, x, G, 34, '#17594f', '#104440');
      }],
    ],
  },
  // Chess: chequered hills guarded by stone pieces.
  kingdom: {
    sky: ['#4a2f7a', '#7a4596', '#b45c9c', '#e87d8e', '#ffab84', '#ffdba0'],
    orb: { x: 0.5, y: 0.52, r: 17, color: '#fff3c4', halo: '#ffcf96' },
    cloud: ['#ffd0c0', '#d98aa8'],
    view: 60,
    ground: { top: '#f3e2bf', body: '#8a5f96', deep: '#6b4682', speck: '#53356c', road: '#e6cda8', check: '#5c3b76' },
    ambient: 'petals',
    birds: true,
    layers: [
      [0.1, (g, G) => { for (const [x, h] of [[70, 58], [190, 80], [320, 60], [440, 88], [570, 64]]) peak(g, '#b0609c', '#95508f', x, G, h, h * 1.3); }],
      [0.2, (g, G) => { castle(g, 70, G - 14, ['#c98cae', '#a06a98', ['#7a4596', '#5a3480']]); castle(g, 400, G - 14, ['#c98cae', '#a06a98', ['#7a4596', '#5a3480']]); checkHill(g, G, 20, 8, 81, '#f0b8a8', '#b878a8'); }],
      [0.5, (g, G) => {
        const W = ['#fffaf0', '#ecd9c4', '#b99ab0'];
        const B = ['#7a5fa0', '#4a3a72', '#30264f'];
        [[34, 'pawn', W], [104, 'rook', B], [196, 'queen', W], [282, 'pawn', B], [352, 'rook', W], [440, 'pawn', W], [512, 'queen', B], [596, 'rook', W]].forEach(([x, k, c]) => statue(g, x, G, k, ...c));
      }],
    ],
  },
  // The Wild West: a railway across a painted canyon.
  canyon: {
    sky: ['#2a5caa', '#4a8cc8', '#86bcd4', '#c8dcc8', '#ffdc9c', '#ffb870'],
    orb: { x: 0.84, y: 0.32, r: 12, color: '#fffbd8', halo: '#ffe89a' },
    cloud: ['#fff6e4', '#eec8a4'],
    view: 60,
    ground: { top: '#ffba74', body: '#d9774a', deep: '#b55a42', speck: '#93443c', road: '#c0694a' },
    ambient: 'dust',
    birds: true,
    train: true,
    layers: [
      [0.1, (g, G) => { mesa(g, 30, G, 70, 46); mesa(g, 190, G, 44, 62); mesa(g, 330, G, 90, 40); mesa(g, 500, G, 56, 58); g.globalCompositeOperation = 'source-atop'; rect(g, 'rgba(255,196,140,0.45)', 0, 0, STRIP, G); g.globalCompositeOperation = 'source-over'; }],
      [0.26, (g, G) => { mesa(g, 90, G, 54, 72); mesa(g, 270, G, 34, 52); mesa(g, 390, G, 70, 82); mesa(g, 560, G, 40, 60); }],
      [0.5, (g, G) => {
        ridge(g, '#e08a52', STRIP, G, 5, 4, 91);
        for (const x of [20, 74, 168, 238, 330, 404, 480, 548, 616]) cactus(g, x, G, 15 + (x % 12));
      }],
    ],
  },
  // Globle: out by the Moon, where the globe floats in front of the player.
  moon: {
    sky: ['#080c24', '#0c1436', '#121e4a', '#1a2a5e', '#243a74', '#34508c'],
    stars: 150,
    cloud: null,
    ground: { top: '#e8ecf6', body: '#b4bcd4', deep: '#949dbc', speck: '#7a83a6', road: '#c4cbe0' },
    ambient: 'meteors',
    layers: [
      [0.14, (g, G) => { ridge(g, '#5a6694', STRIP, G, 20, 14, 101); }],
      [0.3, (g, G) => { ridge(g, '#808bb2', STRIP, G, 10, 8, 102); }],
      [0.5, (g, G) => {
        ridge(g, '#a2acca', STRIP, G, 4, 3, 103);
        for (const x of [90, 330, 560]) { rect(g, '#c8cede', x, G - 24, 1, 24); rect(g, '#ff6259', x + 1, G - 24, 12, 7); rect(g, '#fdf3dc', x + 1, G - 22, 12, 2); }
        for (const x of [180, 440]) {
          rect(g, '#d8a83c', x, G - 14, 22, 8); rect(g, '#ffcf3f', x, G - 14, 22, 2); rect(g, '#e8ecf6', x + 4, G - 25, 14, 11); rect(g, '#7a83a6', x + 14, G - 25, 4, 11);
          rect(g, '#1a2a5e', x + 7, G - 21, 4, 4); rect(g, '#7a83a6', x - 4, G - 7, 3, 7); rect(g, '#7a83a6', x + 23, G - 7, 3, 7); rect(g, '#e8ecf6', x + 10, G - 31, 1, 6); rect(g, '#ff6259', x + 9, G - 32, 3, 2);
        }
        for (const x of [40, 140, 250, 390, 510, 610]) crater(g, x, G - 2, 14 + (x % 8));
      }],
    ],
  },
  // Results: a floodlit stadium at the finish line.
  finish: {
    sky: ['#0b1440', '#13205c', '#1f3080', '#33449c', '#5560b4', '#8a82c8'],
    stars: 80,
    cloud: ['#4a5aa8', '#33428c'],
    view: 0,
    ground: { top: '#fdf3dc', body: '#d0574a', deep: '#a93f42', speck: '#f08a6c', road: '#e87a5c', lanes: true },
    ambient: 'none',
    layers: [
      [0.12, (g, G) => ridge(g, '#2a3a86', STRIP, G, 34, 12, 111)],
      [0.28, (g, G, r) => { stand(g, 10, G, 190, r); stand(g, 225, G, 190, r); stand(g, 440, G, 190, r); for (const x of [6, 210, 428]) floodlight(g, x, G); }],
      [0.5, (g, G) => {
        for (let x = 0; x < STRIP; x += 16) { rect(g, (x / 16) % 2 ? '#fdf3dc' : '#58c7f3', x, G - 6, 16, 6); rect(g, '#1a2552', x, G - 7, 16, 1); }
      }],
    ],
  },
};
