// The runner: a stopwatch with legs and a very long scarf.
import { disc, rect } from '../utils/draw';
import { drawHat } from './hats';
import { INK } from './props';

/**
 * Draws the hero with its feet at (x, y).
 * pose: 'idle' | 'run' | 'jump' | 'cheer' | 'hurt' | 'nervous' | 'panic'
 * streak: right answers in a row. They make the scarf longer and, from three on, set it alight.
 * world: decides which hat they wear.
 */
export function drawHero(g, x, y, t, pose, dir = 1, streak = 0, world = null) {
  x = Math.round(x) + (pose === 'panic' ? (Math.floor(t * 22) % 2 ? 1 : 0) : 0);
  y = Math.round(y);
  const running = pose === 'run';
  const frame = Math.floor(t * 12) % 4;
  const bob = running ? (frame % 2 ? 1 : 0) : pose === 'idle' ? (Math.floor(t * 1.6) % 2 ? 1 : 0) : pose === 'nervous' ? (Math.floor(t * 4) % 2 ? 1 : 0) : 0;
  const R = (c, a, b, w, h) => rect(g, c, dir > 0 ? x + a : x - a - w + 1, y + b, w, h);

  // Shadow
  g.fillStyle = 'rgba(20,32,60,0.28)';
  g.fillRect(x - 8, y, 17, 2);

  // Scarf, streaming out behind
  const flying = running || pose === 'jump';
  const extra = Math.min(16, streak * 3);
  for (let i = 0; i < (flying ? 13 : 9) + extra; i++) {
    const wave = Math.round(Math.sin(t * (flying ? 16 : 5) - i * 0.7) * Math.min(3, i / 5) * (flying ? 0.9 : 0.7));
    const drop = flying ? 0 : Math.min(6, Math.round(i * 0.55));
    if (streak > 2 && i > 4 && Math.floor(t * 14 + i * 3) % 3) R(i % 2 ? '#ffcf3f' : '#ff9d3c', -5 - i, -14 + wave + drop + bob - (Math.floor(t * 12 + i) % 3), 1, 4);
    R(i % 4 === 3 ? '#c93d4b' : '#ff6259', -5 - i, -11 + wave + drop + bob, 1, flying ? 3 : 4);
  }

  // Legs
  const leg = (dx, up, fwd) => {
    R(INK, dx - 1 + fwd, -5, 4, 5 - up);
    R('#3557b8', dx + fwd, -5, 2, 3 - up);
    R('#fdf3dc', dx + fwd, -2 - up, 3, 2);
    R(INK, dx + 3 + fwd, -2 - up, 1, 2);
  };
  if (running) {
    leg(-3, [0, 2, 1, 0][frame], [-3, -1, 2, 1][frame]);
    leg(1, [1, 0, 0, 2][frame], [2, 1, -3, -1][frame]);
  } else if (pose === 'panic') {
    leg(-4, Math.floor(t * 16) % 2, 0);
    leg(1, 1 - (Math.floor(t * 16) % 2), 0);
  } else if (pose === 'nervous') {
    leg(-4, 0, 0);
    leg(1, Math.floor(t * 9) % 2 ? 2 : 0, 1); // an impatient foot
  } else if (pose === 'cheer' || pose === 'jump') {
    leg(-4, 1, -1);
    leg(1, 1, 1);
  } else {
    leg(-4, 0, 0);
    leg(1, 0, 0);
  }

  // Body
  R(INK, -5, -12 + bob, 11, 8);
  R('#4d7be0', -4, -11 + bob, 9, 6);
  R('#3557b8', -4, -7 + bob, 9, 2);
  R('#ffcf3f', 0, -8 + bob, 2, 2);

  // Arms
  if (pose === 'cheer' || pose === 'jump') {
    R(INK, -9, -19, 4, 9); R('#4d7be0', -8, -17, 2, 6); R('#fdf3dc', -8, -19, 2, 2);
    R(INK, 6, -19, 4, 9); R('#4d7be0', 7, -17, 2, 6); R('#fdf3dc', 7, -19, 2, 2);
  } else if (pose === 'panic') {
    // Waving both arms in the air, never together
    for (const [a, up] of [[-10, Math.floor(t * 14) % 2], [7, 1 - (Math.floor(t * 14) % 2)]]) {
      const b = -17 - up * 4;
      R(INK, a, b, 4, 12 + up * 2); R('#4d7be0', a + 1, b + 3, 2, 8 + up * 2); R('#fdf3dc', a, b, 4, 3);
    }
  } else if (pose === 'nervous') {
    // Wringing their hands
    const wring = Math.floor(t * 10) % 2;
    R(INK, -6, -11 + bob, 13, 5); R('#4d7be0', -5, -10 + bob, 11, 3); R('#fdf3dc', -2 + wring, -10 + bob, 3, 3); R('#fdf3dc', 1 - wring, -9 + bob, 2, 2);
  } else {
    const swing = running ? [2, 0, -2, 0][frame] : 0;
    R(INK, -7 + swing, -11 + bob, 4, 6); R('#4d7be0', -6 + swing, -10 + bob, 2, 3); R('#fdf3dc', -6 + swing, -7 + bob, 2, 2);
    R(INK, 4 - swing, -11 + bob, 4, 6); R('#4d7be0', 5 - swing, -10 + bob, 2, 3); R('#fdf3dc', 5 - swing, -7 + bob, 2, 2);
  }

  // Scarf knot
  R('#ff6259', -5, -13 + bob, 11, 3);
  R('#c93d4b', -5, -11 + bob, 11, 1);

  // Stopwatch head
  const tilt = pose === 'hurt' ? (Math.floor(t * 10) % 2 ? 1 : -1) : 0;
  const hx = x + tilt + (running ? dir : 0);
  const hy = y - 21 + bob;
  rect(g, INK, hx - 3, hy - 13, 7, 4);
  rect(g, '#ffcf3f', hx - 2, hy - 12, 5, 2);
  rect(g, INK, hx - 1, hy - 10, 3, 3);
  rect(g, INK, hx + 5, hy - 10, 4, 4);
  rect(g, '#ffcf3f', hx + 6, hy - 9, 2, 2);
  disc(g, INK, hx, hy, 9);
  disc(g, '#ffcf3f', hx, hy, 8);
  disc(g, '#d98a24', hx + 1, hy + 1, 6);
  disc(g, '#fff9e8', hx, hy, 6);
  rect(g, '#ffe98f', hx - 5, hy - 6, 3, 1);
  for (const [a, b] of [[0, -6], [6, 0], [0, 6], [-6, 0]]) rect(g, '#b9a88c', hx + a, hy + b, 1, 1);

  // Face
  const look = dir;
  if (pose === 'hurt') {
    for (const ex of [-3, 3]) {
      rect(g, INK, hx + ex - 1, hy - 2, 1, 1); rect(g, INK, hx + ex + 1, hy - 2, 1, 1);
      rect(g, INK, hx + ex, hy - 1, 1, 1);
      rect(g, INK, hx + ex - 1, hy, 1, 1); rect(g, INK, hx + ex + 1, hy, 1, 1);
    }
    rect(g, '#c93d4b', hx - 1, hy + 3, 3, 1);
  } else if (pose === 'panic') {
    // Eyes wide open with tiny pupils that dart about, and a mouth that screams, then chatters
    const dart = [0, 2, 1, 2, 0, 1][Math.floor(t * 7) % 6];
    rect(g, INK, hx - 5, hy - 4, 11, 5);
    rect(g, INK, hx - 4, hy - 5, 4, 7); rect(g, INK, hx + 1, hy - 5, 4, 7);
    rect(g, '#ffffff', hx - 4, hy - 4, 4, 5); rect(g, '#ffffff', hx + 1, hy - 4, 4, 5);
    rect(g, INK, hx - 4 + dart, hy - 2, 2, 2); rect(g, INK, hx + 1 + dart, hy - 2, 2, 2);
    if (t % 1.5 < 0.95) {
      rect(g, INK, hx - 3, hy + 2, 7, 5); rect(g, '#c93d4b', hx - 2, hy + 3, 5, 3); rect(g, '#ff8f8f', hx - 1, hy + 5, 3, 1);
    } else {
      const bite = Math.floor(t * 20) % 2;
      rect(g, INK, hx - 4, hy + 2, 9, 4 + bite);
      for (const a of [-3, -1, 1, 3]) { rect(g, '#ffffff', hx + a, hy + 3, 1, 1); rect(g, '#ffffff', hx + a, hy + 4 + bite, 1, 1); }
    }
  } else if (pose === 'nervous') {
    const glance = [-1, -1, 0, 1, 1, 0][Math.floor(t * 3.2) % 6]; // where is that clock?
    for (const ex of [-3, 3]) {
      rect(g, INK, hx + ex + glance, hy - 2, 2, 3);
      rect(g, '#ffffff', hx + ex + glance, hy - 2, 1, 1);
      rect(g, INK, hx + ex - (ex < 0 ? 0 : 1), hy - 5, 2, 1);
      rect(g, INK, hx + ex + (ex < 0 ? -1 : 1), hy - 4, 1, 1);
    }
    for (let i = -2; i < 3; i++) rect(g, INK, hx + i, hy + 3 + ((i + Math.floor(t * 6)) & 1), 1, 1);
    rect(g, '#8fe0ff', hx + 5, hy - 5 + Math.floor((t * 5) % 5), 1, 2);
  } else if (pose === 'cheer') {
    for (const ex of [-3, 3]) {
      rect(g, INK, hx + ex - 1, hy - 1, 1, 1); rect(g, INK, hx + ex, hy - 2, 1, 1); rect(g, INK, hx + ex + 1, hy - 1, 1, 1);
    }
    rect(g, '#c93d4b', hx - 2, hy + 1, 5, 2);
    rect(g, '#ff8f8f', hx - 1, hy + 3, 3, 1);
  } else {
    const blink = t % 3.4 < 0.14;
    rect(g, INK, hx - 3 + look, hy - (blink ? 0 : 2), 2, blink ? 1 : 3);
    rect(g, INK, hx + 2 + look, hy - (blink ? 0 : 2), 2, blink ? 1 : 3);
    if (!blink) { rect(g, '#ffffff', hx - 3 + look, hy - 2, 1, 1); rect(g, '#ffffff', hx + 2 + look, hy - 2, 1, 1); }
    rect(g, '#ffb3a0', hx - 4, hy + 2, 2, 1);
    rect(g, '#ffb3a0', hx + 4, hy + 2, 2, 1);
    rect(g, INK, hx + look, hy + 3, 2, 1);
  }

  drawHat(g, world, hx, hy, t, dir);
}
