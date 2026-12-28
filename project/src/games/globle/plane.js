// The little plane of the flat map, seen from above.
import { makeCanvas } from '../../utils/draw';

const ART = ['....kk.........', '....kwk........', '.....kwk.......', 'kk...kwwk......', 'krk...kwwk.....', 'krwkkkkwwwkkkk.', 'kwwwwwwwwwwbbwk', 'krwkkkkwwwkkkk.', 'krk...kwwk.....', 'kk...kwwk......', '.....kwk.......', '....kwk........', '....kk.........'];
const COLOURS = { k: '#0e1730', w: '#fdf3dc', r: '#ff6259', b: '#58c7f3' };
const WAYS = 16;
export const PLANE = 19; // its picture is this many pixels wide and high
const made = [];

/** Its picture and its shadow, turned to the nearest of 16 directions. `angle` in radians, 0 is to the right. */
export function planeFacing(angle) {
  const way = ((Math.round((angle / (Math.PI * 2)) * WAYS) % WAYS) + WAYS) % WAYS;
  if (made[way]) return made[way];
  const [plane, g] = makeCanvas(PLANE, PLANE);
  const [shadow, s] = makeCanvas(PLANE, PLANE);
  const turn = (way / WAYS) * Math.PI * 2;
  const [cos, sin, mid] = [Math.cos(turn), Math.sin(turn), (PLANE - 1) / 2];
  for (let y = 0; y < PLANE; y++) {
    for (let x = 0; x < PLANE; x++) {
      const [dx, dy] = [x - mid, y - mid];
      const dot = ART[Math.round(dy * cos - dx * sin + 6)]?.[Math.round(dx * cos + dy * sin + 7)];
      if (!dot || dot === '.') continue;
      g.fillStyle = COLOURS[dot];
      g.fillRect(x, y, 1, 1);
      s.fillStyle = COLOURS.k;
      s.fillRect(x, y, 1, 1);
    }
  }
  made[way] = { plane, shadow };
  return made[way];
}
