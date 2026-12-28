import { useEffect, useRef, useState } from 'react';
import { fadedPostcard } from '../../scene/pictures';
import { LAST_YEAR, STOPS, clampYear, eraIndex, placeOf, yearAt } from './years';
import { fx } from '../../effects/fx';

const HEIGHT = 72;
const FADE = 10;
const pct = (k) => `${k * 100}%`;

// All eras side by side as one long landscape.
function usePanorama(ref) {
  useEffect(() => {
    const canvas = ref.current;
    let timer;
    const paint = () => {
      const w = canvas.clientWidth;
      if (!w || canvas.width === w) return;
      canvas.width = w;
      canvas.height = HEIGHT;
      const g = canvas.getContext('2d');
      STOPS.forEach((s, i) => {
        const from = Math.round(s.start * w) - (i ? FADE : 0);
        const to = Math.round(s.end * w);
        g.drawImage(fadedPostcard(s.id, to - from, HEIGHT, i ? FADE : 0), from, 0);
      });
    };
    const watch = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(paint, canvas.width > 1 && canvas.dataset.done ? 120 : 0);
      canvas.dataset.done = 'yes';
    });
    watch.observe(canvas);
    return () => {
      clearTimeout(timer);
      watch.disconnect();
    };
  }, [ref]);
}

const KEYS = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 };

/**
 * History as a strip of landscapes. With `onPick` it is a slider: drag it, click it or use the arrow keys.
 * `pins` marks years on it: { year, label, tone: 'guess' | 'true' | 'done' }.
 */
export default function Timeline({ year, onPick, pins = [], bridge = null }) {
  const canvas = useRef(null);
  const strip = useRef(null);
  const holding = useRef(false);
  const [hover, setHover] = useState(null);
  usePanorama(canvas);

  const shown = clampYear(year);
  const era = STOPS[eraIndex(shown)];

  const yearUnder = (e) => {
    const b = strip.current.getBoundingClientRect();
    return yearAt((e.clientX - b.left) / b.width);
  };
  const pick = (next) => {
    const to = clampYear(next);
    if (to === shown) return;
    const step = eraIndex(to);
    if (step !== eraIndex(shown)) fx('era', { step });
    onPick(to);
  };

  const slider = onPick && {
    role: 'slider',
    tabIndex: 0,
    'aria-label': 'Timeline',
    'aria-valuemin': 1,
    'aria-valuemax': LAST_YEAR,
    'aria-valuenow': shown,
    'aria-valuetext': `${shown}, ${era.name}`,
    onPointerDown: (e) => {
      if (e.button > 0) return;
      holding.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      pick(yearUnder(e));
    },
    onPointerMove: (e) => {
      const under = yearUnder(e);
      if (e.pointerType === 'mouse') setHover(under);
      if (holding.current) pick(under);
    },
    onPointerUp: () => { holding.current = false; },
    onPointerCancel: () => { holding.current = false; },
    onPointerLeave: () => setHover(null),
    onKeyDown: (e) => {
      const by = KEYS[e.key];
      if (!by && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      pick(e.key === 'Home' ? 1 : e.key === 'End' ? LAST_YEAR : shown + by);
    },
  };

  return (
    <div className={`timeline ${onPick ? 'timeline--live' : ''}`}>
      <div className="timeline__strip" ref={strip} {...slider}>
        <canvas ref={canvas} className="postcard" aria-hidden="true" />
        <i className="timeline__era" style={{ left: pct(era.start), width: pct(era.end - era.start) }} aria-hidden="true" />
      </div>
      {bridge && (
        <span className="timeline__bridge" style={{ left: pct(Math.min(placeOf(bridge.from), placeOf(bridge.to))), width: pct(Math.abs(placeOf(bridge.to) - placeOf(bridge.from))) }} aria-hidden="true" />
      )}
      {pins.map((p) => (
        <span key={`${p.tone}-${p.label}`} className={`pin pin--${p.tone}`} style={{ left: pct(placeOf(p.year)) }} title={p.title}>
          <b>{p.label}</b>
        </span>
      ))}
      {onPick && <span className="timeline__needle" style={{ left: pct(placeOf(shown)) }} aria-hidden="true" />}
      {onPick && hover !== null && hover !== shown && <span className="timeline__hover" style={{ left: pct(placeOf(hover)) }} aria-hidden="true">{hover}</span>}
      <ol className="timeline__years" aria-hidden="true">
        {STOPS.map((s) => <li key={s.id} className={s.id === era.id ? 'is-now' : ''} style={{ left: pct(s.start) }}>{s.from}</li>)}
        <li style={{ left: '100%' }}>{LAST_YEAR}</li>
      </ol>
    </div>
  );
}
