import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { IDS } from './atlas';
import { cultureOf } from './culture';
import { flatRenderer } from './flatgl';
import { ASPECT, WATER, gridFor, paintGrid, worldFor } from './flatgrid';
import { PLANE, planeFacing } from './plane';
import { reducedMotion } from '../../effects/fx';
import { burst } from '../../effects/front';
import { usePerch } from '../../hooks/usePerch';

const MAX_ZOOM = 12;
const COMPASS = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
const MOVE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const [INK, BONE, SUN] = ['#0e1730', '#fdf3dc', '#ffcf3f'];
const RAD = Math.PI / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// The point a few degrees away from a country, the way the compass says
function toward({ lat, lng }, bearing, far = 2) {
  const [a, b, d] = [lat * RAD, bearing * RAD, far * RAD];
  const to = Math.asin(Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(b));
  return [lng + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(a), Math.cos(d) - Math.sin(a) * Math.sin(to)) / RAD, to / RAD];
}

// Where the sea glints: [lng, lat]
const GLINTS = [[-150, 30], [-135, 5], [-158, -18], [-120, -30], [-100, -8], [-140, 48], [-52, 32], [-38, 14], [-30, 44], [-22, -12], [-12, -34], [-34, -46], [62, -6], [78, -26], [92, -44], [58, -38], [88, 8], [150, 22], [165, 40], [172, 6], [112, -42], [160, -34], [-88, -48], [-172, -44], [20, -50], [140, 6]];

/**
 * The flat hunting ground: drag it round the world, zoom it, point at a country. A plane carries every guess to
 * its country; onLand(guess) runs when it gets there. `ref` offers zoomBy(factor) and look(country).
 */
export default function FlatMap({ guesses, colorOf, onZoom, onTakeOff, onLand, ref }) {
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const labelRef = useRef(null);
  const tipRef = useRef(null);
  const map = useRef({ view: { x: 0, y: 0, zoom: 1 }, goal: null, hover: null, born: 0, landed: null, flight: null }); // everything the drawing loop needs
  const fingers = useRef(new Map());
  const drag = useRef(null);
  const [grabbing, setGrabbing] = useState(false);
  const [won, setWon] = useState(false); // the page around the map changes then, so the hero looks for his spot again
  const newest = guesses[0];

  const live = useRef({});
  useLayoutEffect(() => { live.current = { guesses, colorOf, onZoom, onTakeOff, onLand }; });

  usePerch(boxRef, () => {
    const b = boxRef.current.getBoundingClientRect();
    return { x: b.left + (b.width > 700 ? 94 : b.width * 0.8), y: b.top - 4, talk: 'left' };
  }, won);

  // How far world pixel `to` is from `from`, the short way round
  const across = useCallback((from, to) => {
    const { w } = map.current.world;
    return ((((to - from + w / 2) % w) + w) % w) - w / 2;
  }, []);

  const project = useCallback((place, view = map.current.view) => {
    const { world, w, h } = map.current;
    const [x, y] = world.at(place);
    return [across(view.x, x) * view.zoom + w / 2, (y - view.y) * view.zoom + h / 2];
  }, [across]);

  // Where the middle of the map goes, as near to `x` as it can, for a country to be well inside the frame: the arrows may point far away.
  const showing = useCallback((country, x) => {
    const { w, world } = map.current;
    const room = w * (world.w > w + 2 ? 0.12 : 0.4);
    const off = across(x, world.at([country.lng, country.lat])[0]);
    return x + off - clamp(off, -room, room);
  }, [across]);

  // Sideways the world has no end. Up and down it does.
  const fit = useCallback((v) => {
    const { h, world } = map.current;
    const zoom = clamp(v.zoom, 1, MAX_ZOOM);
    const my = h / 2 / zoom;
    return { zoom, x: v.x, y: clamp(v.y, my, Math.max(my, world.h - my)) };
  }, []);
  const go = useCallback((v, now = false) => {
    const m = map.current;
    if (!m.world) return;
    m.goal = fit(v);
    if (now || reducedMotion()) m.view = m.goal;
    live.current.onZoom(m.goal.zoom);
  }, [fit]);

  // Zooms so that the spot under (x, y), in map pixels, stays where it is.
  const zoomAt = useCallback((k, x, y, now) => {
    const m = map.current;
    if (!m.world) return;
    const from = m.goal;
    const zoom = clamp(from.zoom * k, 1, MAX_ZOOM);
    const [dx, dy] = [(x ?? m.w / 2) - m.w / 2, (y ?? m.h / 2) - m.h / 2];
    go({ zoom, x: from.x + dx / from.zoom - dx / zoom, y: from.y + dy / from.zoom - dy / zoom }, now);
  }, [go]);

  const repaint = useCallback(() => {
    const m = map.current;
    const there = live.current.guesses.filter((v) => m.landed?.has(v.country.id));
    const heat = new Map(there.map((v) => [v.country.id, live.current.colorOf(v.closeness, v.won)]));
    m.look = { heat, lit: m.hover, dusk: Boolean(there[0]?.won) };
    m.basePaint = null;
    m.sharpPaint = null;
  }, []);

  // How many map pixels a country covers when the whole world shows
  const sizeOf = useCallback((id) => {
    const m = map.current;
    return flatRenderer()?.size(id, m.world.w) ?? m.base?.size.get(id) ?? 0;
  }, []);

  // The plane has arrived: the country takes its colour.
  const land = useCallback((guess, quietly) => {
    const m = map.current;
    m.landed.add(guess.country.id);
    m.flight = null;
    m.born = performance.now();
    repaint();
    if (m.world && !quietly) {
      const b = canvasRef.current.getBoundingClientRect();
      const [x, y] = project([guess.country.lng, guess.country.lat]);
      burst(b.left + x * m.pixel, b.top + y * m.pixel, { colors: [live.current.colorOf(guess.closeness, guess.won), BONE, SUN], count: guess.won ? 90 : 26, speed: guess.won ? 90 : 46, lift: 30, life: guess.won ? 1.1 : 0.65 });
      if (guess.won) {
        // Close enough to admire it, and to the left of the result on a wide screen
        const [x0, y0] = m.world.at([guess.country.lng, guess.country.lat]);
        const zoom = clamp(Math.sqrt((0.05 * m.w * m.h) / Math.max(1, sizeOf(guess.country.id))), 2, 7);
        const aside = m.w * m.pixel > 600 ? (0.14 * m.w) / zoom : 0;
        go({ zoom, x: m.goal.x + across(m.goal.x, x0) + aside, y: y0 });
      }
    }
    if (guess.won) setWon(true);
    live.current.onLand?.(guess);
  }, [across, go, project, repaint, sizeOf]);

  /* ---------- Drawing ---------- */
  useEffect(() => {
    const m = map.current;
    const canvas = canvasRef.current;
    const g = canvas.getContext('2d');
    let raf;
    let last = performance.now();
    let still = 0; // ms since the view stopped moving

    const measure = () => {
      const dpr = window.devicePixelRatio || 1;
      const { clientWidth: width, clientHeight: height } = boxRef.current;
      const pixel = Math.max(1, Math.round(dpr * (width < 560 ? 1 : 2))) / dpr; // whole screen pixels stay even
      const w = Math.floor(width / pixel);
      const h = Math.floor(height / pixel);
      if (w < 40 || h < 40 || (w === m.w && h === m.h && pixel === m.pixel)) return;
      const was = m.world ? { zoom: m.goal.zoom, x: m.goal.x / m.world.w, y: m.goal.y / m.world.h } : { zoom: 1, x: 0.5, y: 0.5 };
      m.w = w;
      m.h = h;
      m.pixel = pixel;
      // At its smallest the world just fills the frame. On a narrow screen its sides stick out.
      const world = worldFor(Math.max(w, Math.ceil((h + 1) * ASPECT)));
      m.world = world;
      m.glints = GLINTS.map(world.at);
      m.base = null;
      m.sharp = null;
      canvas.width = w;
      canvas.height = m.h;
      canvas.style.width = `${w * pixel}px`;
      canvas.style.height = `${m.h * pixel}px`;
      const last = was.zoom === 1 && live.current.guesses[0]?.country; // a phone's keyboard makes the map wider and narrower
      m.view = m.goal = fit({ zoom: was.zoom, x: last ? showing(last, was.x * world.w) : was.x * world.w, y: was.y * world.h });
      still = 0;
      repaint();
    };

    const dot = (c, x, y, w, h = w) => {
      g.fillStyle = c;
      g.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), w, h);
    };
    const chevron = (x, y, angle, color) => {
      const spots = [];
      for (const turn of [140, -140]) for (let k = 0; k <= 6; k++) spots.push([x + Math.cos(angle + turn * RAD) * k, y + Math.sin(angle + turn * RAD) * k]);
      for (const [a, b] of spots) dot(INK, a, b, 5);
      for (const [a, b] of spots) dot(color, a, b, 3);
    };
    // Without a graphics card the pictures take too long to make each one anew. The last ones are moved and
    // enlarged instead, and drawn again in full detail once the view rests.
    const drawSlowly = () => {
      const { world, view, look } = m;
      m.base ??= gridFor(world, { x: world.w / 2, y: world.h / 2, zoom: 1 }, world.w, world.h);
      if (still > 130 && view.zoom > 1.01 && m.sharp?.view !== view && !drag.current) {
        m.sharp = gridFor(world, view, m.w, m.h);
        m.sharpPaint = null;
      }
      m.basePaint ??= paintGrid(m.base, look.heat, look.lit, look.dusk);
      if (m.sharp) m.sharpPaint ??= paintGrid(m.sharp, look.heat, look.lit, look.dusk);
      g.fillStyle = WATER[0];
      g.fillRect(0, 0, m.w, m.h);
      wholeWorld();
      if (m.sharp && view.zoom > 1.01) layer(m.sharpPaint, m.sharp.view);
    };
    // The whole world, side by side as often as it takes to fill the frame
    const wholeWorld = () => {
      const { world, view } = m;
      const wide = world.w * view.zoom;
      const y = (0 - view.y) * view.zoom + m.h / 2;
      let x = across(view.x, 0) * view.zoom + m.w / 2;
      while (x > 0) x -= wide;
      for (; x < m.w; x += wide) g.drawImage(m.basePaint, Math.round(x), Math.round(y), Math.round(x + wide) - Math.round(x), Math.round(world.h * view.zoom));
    };
    const layer = (paint, from) => {
      const k = m.view.zoom / from.zoom;
      const x = across(m.view.x, from.x) * m.view.zoom + m.w / 2 - (m.w / 2) * k;
      const y = (from.y - m.view.y) * m.view.zoom + m.h / 2 - (m.h / 2) * k;
      g.drawImage(paint, Math.round(x), Math.round(y), Math.round(m.w * k), Math.round(m.h * k));
    };

    const tag = (el, x, y, below, room) => {
      // At the lower edge there is no space underneath, so it moves next to the country.
      const beside = below && y * m.pixel + el.offsetHeight > m.h * m.pixel - 2;
      el.classList.toggle('is-beside', beside);
      if (beside) {
        const side = x > m.w / 2 ? (x - room - 8) * m.pixel - el.offsetWidth : (x + room + 8) * m.pixel;
        el.style.transform = `translate(${Math.round(side)}px, ${Math.round(m.h * m.pixel - el.offsetHeight - 4)}px)`;
        return;
      }
      const half = el.offsetWidth / 2 + 6;
      const left = clamp(x * m.pixel, half, Math.max(half, m.w * m.pixel - half));
      el.style.transform = `translate(${Math.round(left)}px, ${Math.round(y * m.pixel)}px) translate(-50%, ${below ? 0 : -100}%)`;
      el.style.setProperty('--tail', `${Math.round(clamp(x * m.pixel - left, 14 - half, half - 14))}px`);
    };

    // One picture of the flight. False once the plane has touched down.
    const fly = (now, calm) => {
      const { from, guess, start, time } = m.flight;
      const p = calm ? 1 : (now - start) / time;
      if (p >= 1) {
        land(guess);
        return false;
      }
      const end = m.world.at([guess.country.lng, guess.country.lat]);
      const [dx, dy] = [across(from[0], end[0]), end[1] - from[1]];
      const lift = Math.min(34, Math.hypot(dx, dy) * 0.22);
      const spot = (t) => [across(m.view.x, from[0] + dx * t) * m.view.zoom + m.w / 2, (from[1] + dy * t - m.view.y) * m.view.zoom + m.h / 2 - Math.sin(t * Math.PI) * lift];
      const t = clamp(p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2, 0, 1);
      const steps = Math.max(4, Math.round(Math.hypot(dx, dy) / 7));
      for (let i = 0; i / steps < t - 0.02; i++) dot(BONE, ...spot(i / steps), 2);
      const [x, y] = spot(t);
      const [ax, ay] = spot(Math.min(1, t + 0.02));
      const [bx, by] = spot(Math.max(0, t - 0.02));
      const big = m.pixel < 1.5 ? 2 : 1;
      const art = planeFacing(Math.atan2(ay - by, ax - bx));
      const half = (PLANE * big) / 2;
      const high = Math.sin(t * Math.PI) * lift;
      g.globalAlpha = 0.35;
      g.drawImage(art.shadow, Math.round(x - half + 2), Math.round(y - half + 4 + high * 0.5), PLANE * big, PLANE * big);
      g.globalAlpha = 1;
      g.drawImage(art.plane, Math.round(x - half), Math.round(y - half), PLANE * big, PLANE * big);
      return true;
    };

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(60, now - last);
      last = now;
      if (!m.world) return;
      const { view, goal } = m;
      if (view !== goal) {
        const k = 1 - Math.exp(-dt / 70);
        const zoom = view.zoom * (goal.zoom / view.zoom) ** k;
        // The point between start and goal that stays put while zooming, so a spot under the mouse does not swim
        const t = Math.abs(goal.zoom - view.zoom) < 1e-3 ? k : (1 / view.zoom - 1 / zoom) / (1 / view.zoom - 1 / goal.zoom);
        const next = { zoom, x: view.x + (goal.x - view.x) * t, y: view.y + (goal.y - view.y) * t };
        const near = Math.abs(goal.zoom - zoom) < 0.004 * zoom && Math.hypot(goal.x - next.x, goal.y - next.y) * zoom < 0.4;
        m.view = near ? goal : next;
        still = 0;
      } else still += dt;
      g.imageSmoothingEnabled = false;
      const art = flatRenderer();
      if (art) {
        art.draw(m.world, m.view, m.w, m.h, m.look, m.view.zoom !== m.goal.zoom);
        g.drawImage(art.canvas, 0, 0);
      } else drawSlowly();

      const calm = reducedMotion();
      const { colorOf: paint } = live.current;
      const list = live.current.guesses.filter((v) => m.landed?.has(v.country.id));
      if (!calm) m.glints.forEach(([gx, gy], i) => {
        const beat = (now / 1000 + i * 1.7) % 5;
        if (beat > 1.6) return;
        const x = across(m.view.x, gx) * m.view.zoom + m.w / 2;
        const y = (gy - m.view.y) * m.view.zoom + m.h / 2;
        const long = beat < 0.4 || beat > 1.2 ? 3 : 7;
        dot('#5c97d8', x, y, long, 1);
        if (long === 7) dot('#5c97d8', x + 5, y + 3, 5, 1);
      });
      const latest = list[0];
      // Countries too small to see get a marker of their own.
      for (const v of [...list].reverse()) {
        const seen = sizeOf(v.country.id) * m.view.zoom ** 2;
        if (seen >= 50) continue;
        const [x, y] = project([v.country.lng, v.country.lat]);
        dot(INK, x, y, 11);
        dot(v === latest ? '#ffffff' : BONE, x, y, 9);
        dot(paint(v.closeness, v.won), x, y, 5);
      }

      const label = labelRef.current;
      if (m.flight) label.hidden = true; // it already carries the new name
      if (m.flight && fly(now, calm)) return;
      if (!latest) return;
      const age = (now - m.born) / 1000;
      const [x, y] = project([latest.country.lng, latest.country.lat]);
      const room = clamp(Math.sqrt(sizeOf(latest.country.id) / Math.PI) * m.view.zoom, 7, 46);
      if (!calm && (age < 0.7 || latest.won)) {
        const far = room + ((age / 0.7) % 1) * 26;
        for (let i = 0; i < 28; i++) dot(latest.won ? (i % 2 ? '#4fd17a' : SUN) : BONE, x + Math.cos((i / 28) * Math.PI * 2) * far, y + Math.sin((i / 28) * Math.PI * 2) * far, 2);
      }
      const bearing = COMPASS[latest.bearing];
      let up = false;
      if (!latest.won && bearing !== undefined) {
        const [tx, ty] = project(toward(latest.country, bearing));
        const angle = Math.atan2(ty - y, tx - x);
        up = Math.sin(angle) < -0.3;
        const beat = calm ? -1 : Math.floor(now / 140) % 6;
        for (let i = 0; i < 4; i++) {
          if (!calm && age < 0.2 + i * 0.09) break;
          const far = room + 11 + i * 10;
          // The world is round: past one edge the way goes on at the other.
          const cx = x + Math.cos(angle) * far;
          const round = m.view.zoom > 1.01 || m.world.w > m.w ? cx : ((cx % m.w) + m.w) % m.w;
          chevron(round, y + Math.sin(angle) * far, angle, i === beat ? SUN : BONE);
        }
      }
      const inside = x >= 0 && y >= 0 && x <= m.w && y <= m.h;
      label.hidden = !inside;
      if (inside) {
        const below = up || y < 48;
        label.classList.toggle('is-below', below);
        tag(label, x, y + (below ? 1 : -1) * (Math.min(room, 20) + 9), below, Math.min(room, 20));
      }
    };

    const watch = new ResizeObserver(measure);
    watch.observe(boxRef.current);
    measure();
    raf = requestAnimationFrame(frame);

    const wheel = (e) => {
      const step = clamp(e.deltaY * (e.deltaMode ? 33 : 1), -240, 240);
      const next = clamp(m.goal.zoom * Math.exp(-step * 0.0025), 1, MAX_ZOOM);
      if (Math.abs(next - m.goal.zoom) < 0.001) return; // nothing left to zoom: let the page scroll
      e.preventDefault();
      const b = canvas.getBoundingClientRect();
      zoomAt(next / m.goal.zoom, (e.clientX - b.left) / m.pixel, (e.clientY - b.top) / m.pixel);
    };
    canvas.addEventListener('wheel', wheel, { passive: false });
    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      canvas.removeEventListener('wheel', wheel);
    };
  }, [across, fit, land, project, repaint, showing, sizeOf, zoomAt]);

  /* ---------- Guesses ---------- */
  useEffect(() => {
    const m = map.current;
    const first = !m.landed;
    m.landed ??= new Set();
    const fresh = guesses.filter((v) => !m.landed.has(v.country.id)).reverse();
    if (!fresh.length) {
      repaint();
      return;
    }
    const next = fresh.pop();
    fresh.forEach((v) => land(v, true)); // typed faster than the plane flies
    if (first || !m.world || reducedMotion()) {
      land(next, first);
      return;
    }
    const before = guesses[1]?.country;
    const to = m.world.at([next.country.lng, next.country.lat]);
    const from = before ? m.world.at([before.lng, before.lat]) : [m.goal.x - m.w / 2 - 12, m.world.h * 0.5];
    go({ zoom: 1, x: showing(next.country, m.goal.x), y: m.world.h / 2 }); // back to the whole width
    m.flight = { guess: next, from, start: performance.now(), time: clamp(420 + Math.hypot(across(from[0], to[0]), to[1] - from[1]) * 2, 520, 1000) };
    live.current.onTakeOff?.(next);
  }, [across, colorOf, go, guesses, land, repaint, showing]);

  useImperativeHandle(ref, () => {
    const look = ({ lat, lng }, zoom) => {
      const m = map.current;
      if (!m.world) return;
      const [x, y] = m.world.at([lng, lat]);
      go({ x: m.goal.x + across(m.goal.x, x), y, zoom });
    };
    return {
      look: (country) => look(country, Math.max(3, map.current.goal.zoom)),
      // From the whole world, plus goes to where the action is.
      zoomBy: (k) => {
        const last = live.current.guesses[0]?.country;
        if (k > 1 && last && map.current.goal?.zoom === 1) look(last, k);
        else zoomAt(k);
      },
    };
  }, [across, go, zoomAt]);

  /* ---------- Pointing ---------- */
  const spot = (e) => {
    const b = canvasRef.current.getBoundingClientRect();
    return { x: (e.clientX - b.left) / map.current.pixel, y: (e.clientY - b.top) / map.current.pixel };
  };

  const point = (p) => {
    const m = map.current;
    if (!m.world) return;
    let id = null;
    const art = flatRenderer();
    if (p && art) id = art.pick(clamp(p.x, 0, m.w - 1), clamp(p.y, 0, m.h - 1));
    else if (p && m.base) {
      // The detailed grid knows small countries that the whole map does not show.
      const grid = m.sharp?.view === m.view ? m.sharp : m.base;
      const at = grid === m.sharp ? p : { x: across(m.world.w / 2, (p.x - m.w / 2) / m.view.zoom + m.view.x) + m.world.w / 2, y: (p.y - m.h / 2) / m.view.zoom + m.view.y };
      const [x, y] = [Math.floor(at.x), Math.floor(at.y)];
      const n = x >= 0 && y >= 0 && x < grid.w && y < grid.h ? grid.owner[y * grid.w + x] : 0;
      id = n ? IDS[n - 1] : null;
    }
    if (p) {
      // A marker is easier to hit than the island under it.
      const near = live.current.guesses.find((v) => {
        const [gx, gy] = project([v.country.lng, v.country.lat]);
        return Math.hypot(gx - p.x, gy - p.y) < 6;
      });
      if (near) id = near.country.id;
    }
    if (id !== m.hover) {
      m.hover = id;
      repaint();
    }
    // Guessed countries say their name; the others only hint at it.
    const hit = live.current.guesses.find((v) => v.country.id === id);
    const text = !id ? '' : hit ? `${hit.country.name}${hit.won ? '' : `, ${hit.distanceKm.toLocaleString()} km`}` : cultureOf(id)?.known;
    const tip = tipRef.current;
    tip.hidden = !text;
    if (!text) return;
    tip.textContent = text;
    const half = tip.offsetWidth / 2 + 6;
    const wide = m.w * m.pixel;
    const low = p.y * m.pixel < 60;
    tip.style.transform = `translate(${Math.round(clamp(p.x * m.pixel, half, Math.max(half, wide - half)))}px, ${Math.round(p.y * m.pixel + (low ? 30 : -16))}px) translate(-50%, ${low ? 0 : -100}%)`;
  };

  const spread = () => {
    const [a, b] = [...fingers.current.values()];
    return { far: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };

  const onDown = (e) => {
    if (e.button > 0 || !map.current.world) return;
    const p = spot(e);
    fingers.current.set(e.pointerId, p);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = fingers.current.size === 2 ? { pinch: spread(), moved: true } : { ...p, moved: false };
  };
  const onMove = (e) => {
    const m = map.current;
    if (!m.world) return;
    const p = spot(e);
    const d = drag.current;
    if (!d) {
      if (e.pointerType === 'mouse') point(p);
      return;
    }
    if (!fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, p);
    if (d.pinch) {
      if (fingers.current.size < 2) return;
      const next = spread();
      zoomAt(next.far / Math.max(1, d.pinch.far), next.x, next.y, true);
      go({ ...m.goal, x: m.goal.x - (next.x - d.pinch.x) / m.goal.zoom, y: m.goal.y - (next.y - d.pinch.y) / m.goal.zoom }, true);
      d.pinch = next;
      return;
    }
    if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) < 3) return;
    if (!d.moved) {
      d.moved = true;
      point(null);
      setGrabbing(true);
    }
    const now = performance.now();
    const dt = Math.max(1, now - (d.at ?? now - 16));
    d.vx = (d.vx ?? 0) * 0.6 + ((p.x - d.x) / dt) * 0.4;
    d.vy = (d.vy ?? 0) * 0.6 + ((p.y - d.y) / dt) * 0.4;
    d.at = now;
    go({ ...m.view, x: m.view.x - (p.x - d.x) / m.view.zoom, y: m.view.y - (p.y - d.y) / m.view.zoom }, true);
    Object.assign(d, p);
  };
  const onUp = (e) => {
    const d = drag.current;
    fingers.current.delete(e.pointerId);
    drag.current = fingers.current.size === 1 ? { ...[...fingers.current.values()][0], moved: true } : null;
    setGrabbing(false);
    if (d && !d.moved && e.type === 'pointerup') point(spot(e)); // a tap tells what is there
    // Let go while moving, and the map glides on a little.
    if (d?.vx !== undefined && !drag.current && performance.now() - d.at < 60) {
      const { view } = map.current;
      go({ ...view, x: view.x - (d.vx * 160) / view.zoom, y: view.y - (d.vy * 160) / view.zoom });
    }
  };

  return (
    <div className="flatmap">
      <div className="flatmap__box" ref={boxRef}>
        <canvas
          ref={canvasRef}
          className={`flatmap__canvas ${grabbing ? 'is-grabbing' : ''}`}
          tabIndex={0}
          role="img"
          aria-label="Flat world map. Guesses are coloured by how close they are. Drag it or use the arrow keys to go round the world, and plus and minus to zoom."
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerLeave={(e) => e.pointerType === 'mouse' && !drag.current && point(null)}
          onDoubleClick={(e) => {
            const p = spot(e);
            zoomAt(2, p.x, p.y);
          }}
          onKeyDown={(e) => {
            const m = map.current;
            if (MOVE[e.key] && m.world) {
              e.preventDefault();
              const step = m.w / 6 / m.goal.zoom;
              go({ ...m.goal, x: m.goal.x + MOVE[e.key][0] * step, y: m.goal.y + MOVE[e.key][1] * step });
            } else if (e.key === '+' || e.key === '=') zoomAt(1.5);
            else if (e.key === '-') zoomAt(1 / 1.5);
          }}
        />
        <div className="world__label" ref={labelRef} hidden style={newest && { '--tone': colorOf(newest.closeness, newest.won) }}>
          {newest && <><strong>{newest.country.name}</strong>{!newest.won && <span>{newest.distanceKm.toLocaleString()} km away</span>}</>}
        </div>
        <div className="world__tip" ref={tipRef} hidden />
      </div>
    </div>
  );
}
