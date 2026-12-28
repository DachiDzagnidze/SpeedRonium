import { useEffect, useMemo, useRef, useState } from 'react';
import { cultureOf } from './culture';
import { H, W, buildGrid, tint } from './mapgrid';

const SEA = ['#14234a', '#172850'];
const PIN = ['...kkkkkkk...', '..kwrrrrrrk..', '.kwrrrrrrrrk.', '.krrrkkkrrrk.', '.krrkwwwkrrk.', '.krrkwwwkrrk.', '.krrrkkkrrRk.', '.kRrrrrrrRRk.', '..kRrrrrRRk..', '...kRrrRRk...', '....kRRRk....', '.....kRk.....', '......k......'];
const PIN_PAINT = { k: '#14203c', r: '#4fd17a', R: '#2c9a58', w: '#fdf3dc' };

/** `mark` is a country to put a pin on. The ones nobody guessed then step back into the dark. */
export default function PixelMap({ guesses, colorOf, mark = null }) {
  const ref = useRef(null);
  const [tip, setTip] = useState('');
  const grid = useMemo(() => buildGrid(), []);
  const byId = useMemo(() => new Map(guesses.map((v) => [v.country.id, v])), [guesses]);

  useEffect(() => {
    const g = ref.current.getContext('2d');
    const { owner, ids, size, sphere, projection, paints } = grid;
    let on = true;

    const paint = () => {
      const px = (c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
      g.clearRect(0, 0, W, H);
      const latest = guesses[0]?.country.id;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          const n = owner[i];
          if (!n) {
            if (sphere[i]) px(SEA[(x + y) % 8 === 0 && y % 4 === 0 ? 1 : 0], x, y);
            continue;
          }
          const id = ids[n - 1];
          const hit = byId.get(id);
          const edge = (x + 1 < W && owner[i + 1] !== n) || (y + 1 < H && owner[i + W] !== n);
          if (hit) px(edge ? '#14203c' : id === latest && !on && !hit.won ? '#ffffff' : colorOf(hit.closeness, hit.won), x, y);
          else {
            const coast = y > 0 && !owner[i - W];
            const plain = paints[n - 1][coast ? 3 : edge ? 2 : ((x >> 2) + (y >> 2)) & 1];
            px(mark ? tint(plain, '#2c4278', 0.78) : plain, x, y);
          }
        }
      }
      // Countries too small to see get a marker of their own.
      for (const v of guesses) {
        if ((size.get(v.country.id) || 0) >= 8) continue;
        const at = projection([v.country.lng, v.country.lat]);
        if (!at) continue;
        const [x, y] = at.map(Math.round);
        px('#14203c', x - 3, y - 3, 7, 7);
        px(v.country.id === latest && !on ? '#fff6d8' : '#ffffff', x - 2, y - 2, 5, 5);
        px(colorOf(v.closeness, v.won), x - 1, y - 1, 3, 3);
      }
      const pin = mark && projection([mark.lng, mark.lat]);
      if (pin) {
        const [x, y] = [Math.round(pin[0]), Math.round(pin[1]) - (on ? 0 : 3)];
        PIN.forEach((row, dy) => [...row].forEach((ch, dx) => ch !== '.' && px(PIN_PAINT[ch], x - 6 + dx, y - PIN.length + dy)));
      }
    };

    paint();
    if (!guesses.length) return undefined;
    let n = 0;
    const id = setInterval(() => {
      on = !on;
      paint();
      if (++n >= 6) clearInterval(id);
    }, 160);
    return () => clearInterval(id);
  }, [byId, colorOf, grid, guesses, mark]);

  function handleMove(e) {
    const box = ref.current.getBoundingClientRect();
    const x = Math.floor(((e.clientX - box.left) / box.width) * W);
    const y = Math.floor(((e.clientY - box.top) / box.height) * H);
    const n = grid.owner[y * W + x];
    setTip(n ? byId.get(grid.ids[n - 1])?.country.name || cultureOf(grid.ids[n - 1])?.known || '' : '');
  }

  return (
    <canvas
      ref={ref}
      width={W}
      height={H}
      className="pixelmap"
      title={tip}
      onMouseMove={handleMove}
      role="img"
      aria-label="World map coloured by how close each guess is"
    />
  );
}
