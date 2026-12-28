import { useEffect, useRef } from 'react';
import { BREAKS, DRAW, H, LANDS, W } from '../../scene/wreckage';
import { burst, burstFrom } from '../../effects/front';
import { reducedMotion } from '../../effects/fx';

const DUST = ['#fdf3dc', '#d8c8b0', '#aebfe4'];
const BITS = { clock: ['#ffcf3f', '#ff6259', '#c3cfe2', '#fdf3dc'], heart: ['#ff6259', '#a32c42', '#ff9d8f'] };
const FRAME = 1000 / 30;

/**
 * An alarm clock or a heart that drops in and falls apart. The stylesheet sets its size with --dot.
 * `from` skips that many seconds of the show; `still` starts with the pieces already on the floor.
 */
export default function Wreck({ kind, from = 0, still = false, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas.getContext('2d');
    const paint = (t) => {
      g.clearRect(0, 0, W, H);
      DRAW[kind](g, t);
    };
    if (reducedMotion()) {
      paint(BREAKS + 3);
      return undefined;
    }
    const px = canvas.clientWidth / W;
    const start = performance.now();
    const head = still ? BREAKS + 0.6 : from;
    let raf;
    let last = 0;
    let before = head;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (now - last < FRAME) return;
      last = now;
      const t = head + Math.max(0, now - start) / 1000;
      paint(t);
      if (before < LANDS && t >= LANDS) {
        const b = canvas.getBoundingClientRect();
        for (const k of [0.3, 0.5, 0.7]) burst(b.left + b.width * k, b.bottom - px * 4, { colors: DUST, count: 9, speed: 46, lift: 10, grav: 60, life: 0.5 });
      }
      if (before < BREAKS && t >= BREAKS) burstFrom(canvas, { colors: BITS[kind], count: 26 * px, spots: 5, speed: 74, lift: 44, size: 3, life: 1 });
      before = t;
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [from, kind, still]);
  return <canvas ref={ref} width={W} height={H} className={`wreck ${className}`} aria-hidden="true" />;
}
