// Broken glass: a web of cracks that grows from the spot that was hit, and the pieces that fall out of it.
import { rng } from '../utils/draw';

const lerp = (a, b, k) => a + (b - a) * k;

export function line(g, x0, y0, x1, y1, size) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) g.fillRect(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), size, size);
}

// Calls row(x, y, width) for every row of pixels of a triangle.
function rows(points, row) {
  const p = [...points].sort((a, b) => a[1] - b[1]);
  const edge = (a, b, y) => (b[1] === a[1] ? a[0] : lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])));
  for (let y = Math.round(p[0][1]); y <= p[2][1]; y++) {
    const a = edge(p[0], p[2], y);
    const b = y < p[1][1] ? edge(p[0], p[1], y) : edge(p[1], p[2], y);
    row(Math.round(Math.min(a, b)), y, Math.max(1, Math.round(Math.abs(a - b))));
  }
}

export const triangle = (g, points) => rows(points, (x, y, w) => g.fillRect(x, y, w, 1));

/** Jagged rays, twigs and the rings that join them. `far` is each part’s distance from the middle. */
export class Crack {
  constructor(x, y, max, rays = 13) {
    const r = rng(Math.floor(Math.random() * 1e9));
    Object.assign(this, { x, y, max, reach: 0, shown: 0, lines: [], facets: [] });
    const all = Array.from({ length: rays }, (_, i) => {
      let a = ((i + 0.2 + r() * 0.6) / rays) * Math.PI * 2;
      const end = max * (r() < 0.35 ? 1 : 0.35 + r() * 0.35);
      const points = [[x, y, 0]];
      for (let d = 0; d < end;) {
        const hop = 4 + r() * 5 + d * 0.06;
        d += hop;
        a += (r() - 0.5) * 0.34;
        const [px, py] = points.at(-1);
        const next = [px + Math.cos(a) * hop, py + Math.sin(a) * hop, d];
        this.lines.push({ from: [px, py], to: next, far: d });
        points.push(next);
        if (r() < 0.24 && d > 10) {
          let b = a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5);
          let [tx, ty] = next;
          for (let k = 0; k < 2 + r() * 3; k++) {
            const to = [tx + Math.cos(b) * hop * 0.8, ty + Math.sin(b) * hop * 0.8];
            this.lines.push({ from: [tx, ty], to, far: d + k * hop, thin: true });
            [tx, ty] = to;
            b += (r() - 0.5) * 0.6;
          }
        }
      }
      return points;
    });
    for (const ring of [1, 2, 3, 5, 7]) {
      all.forEach((ray, i) => {
        const other = all[(i + 1) % all.length];
        if (!ray[ring] || !other[ring] || r() < 0.13 * ring) return;
        const far = ray[ring][2];
        this.lines.push({ from: ray[ring], to: other[ring], far, thin: ring > 2 });
        // The pieces between the cracks sit a little crooked, so what is behind them looks shifted.
        if (r() < 0.7) this.facets.push({ points: [ray[ring - 1], ray[ring], other[ring]], far, light: r() < 0.5, dx: r() < 0.5 ? -2 : 2, dy: r() < 0.5 ? -1 : 2 });
      });
    }
  }

  /** Lets the cracks run on towards `reach`. Only the new part is painted. */
  grow(g, dt) {
    if (this.shown >= this.reach) return;
    const from = this.shown;
    this.shown = Math.min(this.reach, from + this.max * 5 * dt);
    const fresh = (p) => p.far > from && p.far <= this.shown;
    for (const f of this.facets) {
      if (!fresh(f)) continue;
      g.fillStyle = f.light ? 'rgba(255, 255, 255, 0.17)' : 'rgba(20, 32, 60, 0.2)';
      triangle(g, f.points);
    }
    const lines = this.lines.filter(fresh);
    for (const shade of [true, false]) {
      for (const l of lines) {
        const strong = Math.max(0.35, 1 - l.far / (this.max * 0.8)) * (l.thin ? 0.7 : 1);
        g.fillStyle = shade ? `rgba(20, 32, 60, ${strong * 0.8})` : l.thin ? `rgba(207, 234, 255, ${strong})` : `rgba(255, 255, 255, ${strong})`;
        const o = shade ? 1 : 0;
        line(g, l.from[0] + o, l.from[1] + o, l.to[0] + o, l.to[1] + o, l.far < 10 && !l.thin ? 2 : 1);
      }
    }
    if (from) return;
    // The spot that was hit: crushed to a star of white dust
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() ** 2 * 11;
      g.fillStyle = i % 3 ? '#ffffff' : '#8fc6ee';
      g.fillRect(Math.round(this.x + Math.cos(a) * d), Math.round(this.y + Math.sin(a) * d), i % 4 ? 1 : 2, 1);
    }
  }

  /** Moves what `source` shows behind each crooked piece. (left, top) is where the source lies on g. */
  bend(g, source, left, top) {
    for (const f of this.facets) {
      if (f.far > this.shown) continue;
      rows(f.points, (x, y, w) => {
        g.clearRect(x, y, w, 1);
        g.drawImage(source, x - left + f.dx, y - top + f.dy, w, 1, x, y, w, 1);
      });
    }
  }
}

/* ---------- Loose pieces ---------- */
export function shard(x, y, { out = 40, up = 30, size = 4, wait = 0 } = {}) {
  const a = Math.random() * Math.PI * 2;
  return {
    x, y, wait, vx: Math.cos(a) * out * (0.3 + Math.random() * 0.7), vy: Math.sin(a) * out - up,
    size: size * (0.6 + Math.random() * 0.8), turn: Math.random() * 6, spin: (Math.random() - 0.5) * 14, light: Math.random(),
  };
}

/** Moves and draws the pieces, and returns the ones that are still on the screen. */
export function dropShards(g, list, dt, floor) {
  for (const s of list) {
    if (s.wait > 0) s.wait -= dt;
    else {
      s.vy += 330 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.turn += s.spin * dt;
    }
    const corner = (i, size) => [s.x + Math.cos(s.turn + i * 2.1) * size, s.y + Math.sin(s.turn + i * 2.1) * size];
    g.fillStyle = '#14203c';
    triangle(g, [0, 1, 2].map((i) => corner(i, s.size + 1.5)));
    g.fillStyle = Math.sin(s.turn * 2) > 0.5 ? '#ffffff' : s.light > 0.5 ? '#cfeaff' : '#8fc6ee';
    triangle(g, [0, 1, 2].map((i) => corner(i, s.size)));
  }
  return list.filter((s) => s.y < floor + 20);
}
