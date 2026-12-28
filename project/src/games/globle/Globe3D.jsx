import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import PixelIcon from '../../components/ui/PixelIcon';
import FlatMap from './FlatMap';
import { cultureOf } from './culture';
import { loadGlobe, prefersFlat } from './globeLoader';
import { setStage } from '../../effects/fx';
import { burst } from '../../effects/front';

const TURN = { ArrowLeft: [0, -25], ArrowRight: [0, 25], ArrowUp: [18, 0], ArrowDown: [-18, 0] };

/** Keeps a centred tag on the screen: x within the canvas box b, moved in from the edges when needed. */
const inside = (x, tag, b) => {
  const half = tag.offsetWidth / 2 + 8;
  return Math.max(half - b.left, Math.min(document.documentElement.clientWidth - half - b.left, x));
};

/**
 * The hunting ground. Shows the 3D globe, or the flat map when WebGL is missing or the player prefers it.
 * onLand(guess) runs once per guess, when the globe has rolled there.
 */
export default function Globe3D({ guesses, countries, colorOf, onLand, onTakeOff, ref }) {
  const canvasRef = useRef(null);
  const spotRef = useRef(null);
  const labelRef = useRef(null);
  const tipRef = useRef(null);
  const globeRef = useRef(null);
  const flatRef = useRef(null);
  const landed = useRef(new Set());
  const pointer = useRef(null);
  const fingers = useRef(new Map()); // two of them pinch
  const peek = useRef(null); // a country tapped without a mouse: { id, x, y, until }
  const [mode, setMode] = useState(() => (prefersFlat() ? 'flat' : 'loading')); // 'loading' | 'globe' | 'flat' | 'broken'
  const [zoomed, setZoomed] = useState(1);
  const [grabbing, setGrabbing] = useState(false);
  const flat = mode === 'flat' || mode === 'broken';

  // The engine calls back outside React, so keep the newest props within reach.
  // A layout effect, because without a flight (flat map, reduced motion) a guess lands before ordinary effects run.
  const live = useRef({});
  useLayoutEffect(() => {
    live.current = { guesses, countries, colorOf, onLand, onTakeOff };
  });

  const report = useCallback((guess) => {
    if (landed.current.has(guess.country.id)) return;
    landed.current.add(guess.country.id);
    const g = globeRef.current;
    if (g && canvasRef.current) {
      const b = canvasRef.current.getBoundingClientRect();
      const at = g.project(g.latest.dir, 0.05);
      burst(b.left + at.x, b.top + at.y, {
        colors: [live.current.colorOf(guess.closeness, guess.won), '#fdf3dc', '#ffcf3f'],
        count: guess.won ? 90 : 14 + Math.round(guess.closeness * 22), speed: guess.won ? 90 : 46, lift: 30, life: guess.won ? 1.1 : 0.65,
      });
    }
    live.current.onLand?.(guess, g?.portrait(guess.country.id));
  }, []);

  useEffect(() => {
    if (flat) return undefined;
    let gone = false;
    let engine;
    let watch;
    const canvas = canvasRef.current;
    const lost = (e) => {
      e.preventDefault();
      setMode('broken');
    };

    // The canvas fills the page, so the globe has room to grow. The spot in the layout says where it sits.
    let put = '';
    const fit = () => {
      if (!engine || !spotRef.current) return; // the page can be gone a frame before the engine is
      const b = canvas.getBoundingClientRect();
      const s = spotRef.current.getBoundingClientRect();
      const form = canvas.closest('.app')?.querySelector('.hunt');
      const next = {
        w: canvas.clientWidth, h: canvas.clientHeight, cx: s.left - b.left + s.width / 2, cy: s.top - b.top + s.width / 2, radius: s.width / 2,
        floor: form ? form.getBoundingClientRect().top - b.top : canvas.clientHeight,
      };
      const key = Object.values(next).map(Math.round).join();
      if (key !== put) engine.resize(next);
      put = key;
    };

    const everyFrame = (g) => {
      fit();
      const b = canvas.getBoundingClientRect();
      setStage({
        // Zoomed in, the top of the globe is far above the screen, and the runner with it.
        perch: { x: b.left + g.cx, y: Math.max(-120, b.top + g.cy - g.radius * g.zoom * 1.015 + g.ball.position.y * -g.radius) },
        push: g.speed * (Math.PI / 180) * g.radius * 0.6,
      });
      const p = pointer.current;
      if (peek.current && (peek.current.until < g.t || g.flight || p?.down)) peek.current = null;
      const spot = p && !p.down ? p : peek.current;
      const over = !spot || g.flight ? null : peek.current ? peek.current.id : g.pick(p.x, p.y);
      g.hover = over;
      const { guesses: list } = live.current;
      const tip = tipRef.current;
      if (tip) {
        // Guessed countries say their name; the others only hint at it.
        const known = over && over !== g.latest?.guess.country.id && (list.find((v) => v.country.id === over)?.country.name || cultureOf(over)?.known);
        tip.hidden = !known;
        if (known) {
          if (tip.textContent !== known) tip.textContent = known;
          tip.style.transform = `translate(${Math.round(inside(spot.x, tip, b))}px, ${Math.round(spot.y - 34)}px) translate(-50%, -100%)`;
        }
      }
      const label = labelRef.current;
      if (label) {
        const at = g.flight ? null : g.badge;
        label.hidden = !at?.front;
        if (at?.front) {
          // Keep the name out of the way of the arrows.
          const below = g.latest.guess.bearing?.startsWith('N') || g.latest.guess.won;
          label.classList.toggle('is-below', Boolean(below));
          const [x, y] = below ? [at.foot.x, at.foot.y + 16] : [at.top.x, at.top.y - 20];
          label.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, ${below ? 0 : -100}%)`;
        }
      }
    };

    canvas.addEventListener('webglcontextlost', lost);
    loadGlobe()
      .then(({ Globe }) => {
        if (gone) return;
        // Whole screen pixels, so every block of the globe comes out even
        const dpr = window.devicePixelRatio || 1;
        const pixel = Math.max(1, Math.round(dpr * (spotRef.current.clientWidth < 430 ? 1.1 : 1.6))) / dpr;
        engine = new Globe(canvas, { pixel, onFrame: everyFrame, onLand: report });
        globeRef.current = engine;
        // When the game is lost the scene breaks the globe, and asks for its picture first.
        setStage({
          globe: () => {
            const { zoom, cx, cy } = engine;
            const r = engine.radius * 1.12;
            engine.zoom = 1;
            engine.render();
            engine.zoom = zoom;
            const c = document.createElement('canvas');
            c.width = c.height = Math.round(r); // half size: the scene has bigger pixels anyway
            const k = canvas.width / canvas.clientWidth;
            c.getContext('2d').drawImage(canvas, (cx - r) * k, (cy - r) * k, r * 2 * k, r * 2 * k, 0, 0, c.width, c.height);
            const b = canvas.getBoundingClientRect();
            return { c, x: b.left + cx, y: b.top + cy, r };
          },
        });
        watch = new ResizeObserver(fit);
        watch.observe(canvas);
        watch.observe(spotRef.current);
        fit();
        const { guesses: list, countries: all, colorOf: paint } = live.current;
        engine.setCountries(all);
        if (list[0]) {
          // Catch up with guesses made while it was loading or while the flat map was showing.
          engine.flyTo(list[0], paint(list[0].closeness, list[0].won));
          engine.setGuesses(list, paint);
          if (landed.current.has(list[0].country.id) && engine.flight) engine.land();
        }
        setMode('globe');
      })
      .catch(() => {
        if (!gone) setMode('broken');
      });

    const wheel = (e) => {
      const g = globeRef.current;
      if (!g) return;
      const b = canvas.getBoundingClientRect();
      const [x, y] = [e.clientX - b.left, e.clientY - b.top];
      if (!g.spotAt(x, y)) return;
      const step = Math.max(-240, Math.min(240, e.deltaY * (e.deltaMode ? 33 : 1)));
      const next = Math.max(1, Math.min(g.maxZoom, g.zoomTo * Math.exp(-step * 0.0023)));
      if (Math.abs(next - g.zoomTo) < 0.001) return; // nothing left to zoom: let the page scroll
      e.preventDefault();
      g.setZoom(next, x, y);
      setZoomed(next);
    };
    canvas.addEventListener('wheel', wheel, { passive: false });

    return () => {
      gone = true;
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('wheel', wheel);
      watch?.disconnect();
      engine?.destroy();
      globeRef.current = null;
      setStage({ perch: null, push: 0, globe: null });
    };
  }, [flat, report]);

  // A new guess sends the globe rolling.
  const newest = guesses[0];
  const seen = useRef(null);
  useLayoutEffect(() => {
    const g = globeRef.current;
    if (newest && seen.current !== newest.country.id) {
      seen.current = newest.country.id;
      if (g) {
        live.current.onTakeOff?.(newest);
        labelRef.current.hidden = true; // it already carries the new name
        g.setZoom(1);
        setZoomed(1);
        g.flyTo(newest, colorOf(newest.closeness, newest.won));
      }
    }
    g?.setGuesses(guesses, colorOf);
  }, [colorOf, guesses, newest]);

  useEffect(() => {
    globeRef.current?.setCountries(countries);
  }, [countries]);

  useImperativeHandle(ref, () => ({
    look: (country) => {
      globeRef.current?.look(country.lat, country.lng);
      flatRef.current?.look(country);
    },
  }), []);

  const zoomBy = (k) => {
    flatRef.current?.zoomBy(k);
    const g = globeRef.current;
    if (!g) return;
    g.setZoom(g.zoomTo * k);
    setZoomed(g.zoomTo);
  };

  const at = (e) => {
    const b = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top, t: e.timeStamp };
  };
  // Two fingers: how far apart they are, and the point between them
  const pinch = () => {
    const [a, b] = [...fingers.current.values()];
    return { wide: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const onDown = (e) => {
    const g = globeRef.current;
    const p = at(e);
    if (!g || e.button > 0 || !g.spotAt(p.x, p.y)) return;
    if (e.pointerType === 'touch') fingers.current.set(e.pointerId, p);
    if (fingers.current.size === 2 && !g.flight) {
      g.release(0, 0);
      pointer.current = { ...p, down: true, moved: 99, trail: [p], pinch: { wide: pinch().wide, zoom: g.zoomTo } };
      return;
    }
    // A click during a flight brings the plane down at once.
    if (g.flight) g.hurry();
    if (!g.grab()) return;
    canvasRef.current.setPointerCapture(e.pointerId);
    pointer.current = { ...p, down: true, moved: 0, trail: [p] };
    setGrabbing(true);
  };
  const onMove = (e) => {
    const g = globeRef.current;
    if (!g) return;
    const p = at(e);
    const was = pointer.current;
    if (!was?.down) {
      pointer.current = e.pointerType === 'mouse' ? p : null;
      if (e.pointerType === 'mouse') canvasRef.current.classList.toggle('is-off', !g.spotAt(p.x, p.y));
      return;
    }
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, p);
    if (was.pinch) {
      if (fingers.current.size < 2) return;
      const { wide, x, y } = pinch();
      g.setZoom((was.pinch.zoom * wide) / was.pinch.wide, x, y);
      setZoomed(g.zoomTo);
      return;
    }
    g.drag(p.x - was.x, p.y - was.y);
    pointer.current = { ...p, down: true, moved: was.moved + Math.hypot(p.x - was.x, p.y - was.y), trail: [...was.trail, p].filter((q) => p.t - q.t < 90) };
  };
  const onUp = (e) => {
    const g = globeRef.current;
    const was = pointer.current;
    fingers.current.delete(e.pointerId);
    if (!g || !was?.down) return;
    if (was.pinch) {
      // Lifting one finger ends the pinch; the globe stays put until both are gone.
      if (!fingers.current.size) pointer.current = null;
      setGrabbing(false);
      return;
    }
    const p = at(e);
    const first = was.trail[0];
    const dt = Math.max(16, p.t - first.t) / 1000;
    g.release(...(was.moved > 4 && p.t - was.t < 90 ? [(p.x - first.x) / dt, (p.y - first.y) / dt] : [0, 0]));
    if (was.moved < 5) {
      const id = g.pick(p.x, p.y);
      const hit = guesses.find((v) => v.country.id === id);
      if (hit) g.look(hit.country.lat, hit.country.lng);
      else if (id && e.pointerType !== 'mouse') peek.current = { id, x: p.x, y: p.y, until: g.t + 2.4 };
    }
    pointer.current = e.pointerType === 'mouse' ? p : null;
    setGrabbing(false);
  };

  const onDouble = (e) => {
    const g = globeRef.current;
    const p = at(e);
    if (!g || g.flight || !g.spotAt(p.x, p.y)) return;
    g.setZoom(g.zoomTo * 2, p.x, p.y);
    setZoomed(g.zoomTo);
  };

  // Only for this game. The next one starts with the globe again, unless the settings say otherwise.
  const toggle = () => {
    setMode(flat ? 'loading' : 'flat');
    setZoomed(1);
  };

  return (
    <div className={`world ${flat ? 'world--flat' : ''} ${grabbing ? 'is-grabbing' : ''} ${zoomed > 1.01 ? 'is-near' : ''}`}>
      {!flat && (
        <div className="world__sky">
          <canvas
            ref={canvasRef}
            className="world__globe"
            tabIndex={0}
            role="img"
            aria-label="Globe with every country in its own colour. Guesses are coloured by how close they are. Drag it or use the arrow keys to turn it, and plus and minus to zoom."
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onDoubleClick={onDouble}
            onPointerLeave={() => { if (!pointer.current?.down) pointer.current = null; }}
            onKeyDown={(e) => {
              if (TURN[e.key]) {
                e.preventDefault();
                globeRef.current?.nudge(...TURN[e.key]);
              } else if (e.key === '+' || e.key === '=') zoomBy(1.4);
              else if (e.key === '-') zoomBy(1 / 1.4);
            }}
          />
          <div className="world__tip" ref={tipRef} hidden />
          <div className="world__label" ref={labelRef} hidden style={newest && { '--tone': colorOf(newest.closeness, newest.won) }}>
            {newest && <><strong>{newest.country.name}</strong>{!newest.won && <span>{newest.distanceKm.toLocaleString()} km away</span>}</>}
          </div>
        </div>
      )}
      <div className="world__frame">
      {flat
        ? <FlatMap ref={flatRef} guesses={guesses} colorOf={colorOf} onZoom={setZoomed} onTakeOff={onTakeOff} onLand={report} />
        : <div className="world__spot" ref={spotRef}>{mode === 'loading' && <p className="world__wait">Shaping the planet…</p>}</div>}
      <div className="world__tools">
        <button type="button" className="btn btn--icon" onClick={() => zoomBy(1.8)} disabled={zoomed >= (flat ? 11.9 : 15.9)} aria-label="Zoom in" title="Zoom in"><PixelIcon name="plus" size={16} /></button>
        <button type="button" className="btn btn--icon" onClick={() => zoomBy(1 / 1.8)} disabled={zoomed <= 1.01} aria-label="Zoom out" title="Zoom out"><PixelIcon name="minus" size={16} /></button>
        {mode !== 'broken' && (
          <button type="button" className="btn btn--icon" onClick={toggle} aria-label={flat ? 'Show the globe' : 'Show a flat map'} title={flat ? 'Show the globe' : 'Show a flat map'}>
            <PixelIcon name={flat ? 'globe' : 'map'} size={16} />
          </button>
        )}
      </div>
      </div>
    </div>
  );
}
