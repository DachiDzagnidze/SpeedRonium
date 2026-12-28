import { useEffect, useRef } from 'react';
import { reducedMotion } from '../../effects/fx';
import { disc, rect } from '../../utils/draw';

const INK = '#14203c';
const [W, H] = [40, 46];

const CRACKS = [[[1, -15], [3, -12], [0, -9], [2, -6], [0, -3]], [[-15, 5], [-11, 5], [-9, 9], [-6, 11]]];

// The clock that stands in for a digit. mood: 'lost' | 'broken' | 'asleep' | 'puzzled'
function drawClock(g, t, mood) {
  g.clearRect(0, 0, W, H);
  const x = 20;
  const y = 27 + (mood === 'asleep' ? Math.floor(t * 1.2) % 2 : 0);
  rect(g, INK, x - 5, y - 24, 11, 6);
  rect(g, '#ffcf3f', x - 4, y - 23, 9, 3);
  rect(g, INK, x - 2, y - 20, 5, 5);
  rect(g, INK, x + 11, y - 17, 6, 6);
  rect(g, '#ffcf3f', x + 12, y - 16, 3, 3);
  disc(g, INK, x, y, 18);
  disc(g, '#ffcf3f', x, y, 16);
  disc(g, '#d98a24', x + 1, y + 1, 13);
  disc(g, '#fff9e8', x, y, 13);
  for (const [a, b] of [[0, -11], [11, 0], [0, 11], [-11, 0]]) rect(g, '#b9a88c', x + a, y + b, 1, 1);

  if (mood === 'broken') {
    for (const ex of [-5, 5]) for (let k = -2; k <= 2; k++) { rect(g, INK, x + ex + k, y - 2 + k, 1, 1); rect(g, INK, x + ex + k, y - 2 - k, 1, 1); }
    for (let i = -4; i <= 4; i++) rect(g, INK, x + i, y + 7 + ((i + 8) % 4 < 2 ? 0 : 1), 1, 1);
    for (const line of CRACKS) for (let i = 1; i < line.length; i++) {
      const [[a, b], [c, d]] = [line[i - 1], line[i]];
      const n = Math.max(Math.abs(c - a), Math.abs(d - b));
      for (let k = 0; k <= n; k++) rect(g, INK, x + Math.round(a + ((c - a) * k) / n), y + Math.round(b + ((d - b) * k) / n), 1, 1);
    }
    return;
  }
  if (mood === 'asleep') {
    for (const ex of [-6, 3]) { rect(g, INK, x + ex, y - 1, 4, 1); rect(g, INK, x + ex, y - 2, 1, 1); rect(g, INK, x + ex + 3, y - 2, 1, 1); }
    disc(g, INK, x, y + 6, Math.floor(t * 1.2) % 2 ? 2 : 1);
    for (let i = 0; i < 2; i++) { // Z z
      const age = (t * 0.4 + i / 2) % 1;
      const [zx, zy, s] = [x + 9 + Math.round(age * 6), y - 13 - Math.round(age * 12), age > 0.45 ? 4 : 3];
      if (age > 0.9) continue;
      rect(g, '#fdf3dc', zx, zy, s, 1);
      rect(g, '#fdf3dc', zx, zy + s - 1, s, 1);
      for (let k = 1; k < s - 1; k++) rect(g, '#fdf3dc', zx + s - 1 - k, zy + k, 1, 1);
    }
    return;
  }
  // Looking around: where did everything go?
  const glance = [-2, -2, 0, 2, 2, 0][Math.floor(t * 1.8) % 6];
  const blink = t % 3.2 < 0.14;
  for (const ex of [-6, 4]) {
    rect(g, INK, x + ex + glance, y - (blink ? 1 : 4), 3, blink ? 1 : 5);
    if (!blink) rect(g, '#ffffff', x + ex + glance, y - 4, 1, 2);
  }
  rect(g, '#ffb3a0', x - 9, y + 3, 3, 2);
  rect(g, '#ffb3a0', x + 7, y + 3, 3, 2);
  if (mood === 'puzzled') { rect(g, INK, x - 7, y - 8, 4, 1); rect(g, INK, x + 3, y - 7, 4, 1); for (let i = -3; i <= 3; i++) rect(g, INK, x + i, y + 6 + ((i + 9) & 1), 1, 1); }
  else disc(g, INK, x + Math.sign(glance), y + 7, 2);
}

function Clock({ mood }) {
  const ref = useRef(null);
  useEffect(() => {
    const g = ref.current.getContext('2d');
    if (reducedMotion()) {
      drawClock(g, 0.6, mood);
      return undefined;
    }
    const paint = () => drawClock(g, performance.now() / 1000, mood);
    paint();
    const id = setInterval(paint, 80);
    return () => clearInterval(id);
  }, [mood]);
  return <canvas ref={ref} width={W} height={H} className="oops__clock" />;
}

/** `code` is written in big letters, with a clock in place of every "@". `children` are the buttons. */
export default function ErrorPage({ code, mood, title, text, children, details, alone = false }) {
  return (
    <main className={`oops ${alone ? 'oops--alone' : ''}`}>
      <div className="oops__code" aria-hidden="true">
        {[...code].map((ch, i) => (ch === '@' ? <Clock key={i} mood={mood} /> : <span key={i}>{ch}</span>))}
      </div>
      <div className="panel oops__card" role="alert">
        <h1>{title}</h1>
        <p>{text}</p>
        <div className="oops__actions">{children}</div>
        {details && <details className="oops__what"><summary>What happened</summary><code>{details}</code></details>}
      </div>
    </main>
  );
}
