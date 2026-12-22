import { useEffect, useMemo, useRef, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-50m.json';
import { SkipForward, CheckCircle2, Globe, Search, ZoomIn, ZoomOut, Maximize } from 'lucide-react';
import {
  INITIAL_VIEW,
  MAP_H,
  MAP_W,
  clientToSvg,
  panView,
  pinchView,
  zoomAround,
} from '../../utils/mapView';

const DRAG_THRESHOLD_PX = 5; // moving less than this still counts as a click on a country

function closenessToColor(closeness, won) {
  if (won) return '#22c55e'; // exact match green
  // Interpolate pale yellow (#fde68a) -> orange (#f97316) -> deep crimson (#dc2626)
  if (closeness >= 0.85) return '#dc2626';
  if (closeness >= 0.7) return '#ef4444';
  if (closeness >= 0.55) return '#f97316';
  if (closeness >= 0.4) return '#fb923c';
  if (closeness >= 0.25) return '#fbbf24';
  return '#fde68a';
}

export default function GlobleGame({ runId, onComplete, onSkip }) {
  const [countries, setCountries] = useState([]);
  const [query, setQuery] = useState('');
  const [guesses, setGuesses] = useState([]); // [{ country, won, distanceKm, bearing, closeness }]
  const [finished, setFinished] = useState(null); // { target, score, timeSec, timePenalty }
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch('/api/countries')
      .then((r) => r.json())
      .then(setCountries)
      .catch(() => {});
  }, []);

  const { features, pathGen, projection } = useMemo(() => {
    const fc = feature(worldAtlas, worldAtlas.objects.countries);
    const proj = geoNaturalEarth1().scale(175).translate([480, 255]);
    return {
      features: fc.features,
      pathGen: geoPath().projection(proj),
      projection: proj,
    };
  }, []);

  // Turning each country's shape into SVG path text is slow, so do it only once.
  const pathStrings = useMemo(() => features.map((f) => pathGen(f)), [features, pathGen]);

  const guessedMap = useMemo(() => {
    const m = new Map();
    for (const g of guesses) m.set(g.country.id, g);
    return m;
  }, [guesses]);

  const countryById = useMemo(() => {
    const m = new Map();
    for (const c of countries) m.set(c.id, c);
    return m;
  }, [countries]);

  const filteredCountries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return countries
      .filter((c) => !guessedMap.has(c.id) && c.name.toLowerCase().includes(q))
      .slice(0, 8);
  }, [countries, guessedMap, query]);

  // ---- Zoom and pan -------------------------------------------------------
  // `view` = { k: zoom level, x, y: shift }. The math lives in utils/mapView.js.
  const [view, setView] = useState(INITIAL_VIEW);
  const viewRef = useRef(view); // latest view, readable inside event handlers
  const svgRef = useRef(null);
  const pointers = useRef(new Map()); // fingers / mouse currently pressed down
  const gesture = useRef(null); // the drag or pinch in progress
  const movedRef = useRef(false); // true after a drag/pinch, so it is NOT treated as a click

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  // The mouse wheel needs a non-passive listener, otherwise the page would scroll as well.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; // Firefox reports lines, not pixels
      const p = clientToSvg(el.getBoundingClientRect(), e.clientX, e.clientY);
      setView((v) => zoomAround(v, p.x, p.y, Math.exp(-delta * 0.0015)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  function beginPinch() {
    const [a, b] = [...pointers.current.values()];
    const rect = svgRef.current.getBoundingClientRect();
    return {
      type: 'pinch',
      startView: viewRef.current,
      startDist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      startCenter: clientToSvg(rect, (a.x + b.x) / 2, (a.y + b.y) / 2),
    };
  }

  function handlePointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      movedRef.current = false;
      gesture.current = { type: 'pan', startX: e.clientX, startY: e.clientY, startView: viewRef.current, active: false };
    } else if (pointers.current.size === 2) {
      movedRef.current = true; // two fingers are never a click
      gesture.current = beginPinch();
    }
  }

  function handlePointerMove(e) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    const rect = svgRef.current.getBoundingClientRect();

    if (g.type === 'pan' && pointers.current.size === 1) {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (!g.active) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return; // still just a click
        g.active = true;
        movedRef.current = true;
        try {
          svgRef.current.setPointerCapture(e.pointerId); // keep receiving moves outside the map
        } catch {
          /* not supported, dragging still works inside the map */
        }
      }
      setView(panView(g.startView, dx * (MAP_W / rect.width), dy * (MAP_H / rect.height)));
    } else if (g.type === 'pinch' && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const center = clientToSvg(rect, (a.x + b.x) / 2, (a.y + b.y) / 2);
      setView(pinchView(g.startView, g.startCenter, center, dist / g.startDist));
    }
  }

  function handlePointerEnd(e) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      gesture.current = null;
    } else if (pointers.current.size === 1) {
      // one finger lifted after a pinch: carry on panning with the other one
      const [p] = [...pointers.current.values()];
      gesture.current = { type: 'pan', startX: p.x, startY: p.y, startView: viewRef.current, active: true };
    }
  }

  const zoomBy = (factor) => setView((v) => zoomAround(v, MAP_W / 2, MAP_H / 2, factor));
  const isZoomed = view.k > 1;

  async function guessCountry(countryId) {
    if (finished || submitting || guessedMap.has(countryId)) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/globle/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId, countryId }),
      });
      const data = await res.json();
      if (!res.ok) return;

      const nextGuesses = [data, ...guesses];
      setGuesses(nextGuesses);
      setQuery('');

      // The server decides when the game is over and what the score is.
      if (data.finished) {
        setFinished({
          target: data.country,
          score: data.score,
          timeSec: data.timeSec,
          timePenalty: data.timePenalty,
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <span style={{ color: 'var(--accent)', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Globle • 195 Countries Heat-Map
          </span>
          <h2 style={{ margin: '4px 0 0', fontSize: '1.45rem' }}>Find the Mystery Country (Unlimited Attempts)</h2>
        </div>
        {!finished && (
          <button className="btn btn-skip" onClick={onSkip} type="button">
            <SkipForward size={16} /> Skip (F)
          </button>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, fontSize: '0.88rem', color: 'var(--text-muted)', flexWrap: 'wrap', gap: 8 }}>
        <span>Guesses: <strong>{guesses.length}</strong> • Wrong guess penalty: <strong>-3 pts</strong></span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          Far <span style={{ width: 14, height: 10, background: '#fde68a', display: 'inline-block', borderRadius: 2 }} />
          <span style={{ width: 14, height: 10, background: '#f97316', display: 'inline-block', borderRadius: 2 }} />
          <span style={{ width: 14, height: 10, background: '#dc2626', display: 'inline-block', borderRadius: 2 }} /> Hot
        </span>
      </div>

      {/* Interactive World Map (scroll or pinch to zoom, drag to move) */}
      <div style={{ position: 'relative', background: '#070b14', border: '1px solid var(--border)', borderRadius: 16, overflow: 'hidden', marginBottom: 16 }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          style={{
            width: '100%',
            height: 'auto',
            display: 'block',
            userSelect: 'none',
            // Zoomed in: the map owns finger drags. Zoomed out: a vertical swipe still scrolls the page.
            touchAction: isZoomed ? 'none' : 'pan-y',
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
        >
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            {features.map((feat, idx) => {
              const g = feat.id ? guessedMap.get(feat.id) : null;
              const knownCountry = feat.id ? countryById.get(feat.id) : null;
              const fill = g ? closenessToColor(g.closeness, g.won) : '#1e293b';
              return (
                <path
                  key={feat.id || idx}
                  d={pathStrings[idx]}
                  fill={fill}
                  stroke="#0f172a"
                  strokeWidth={0.6 / view.k}
                  style={{ cursor: knownCountry && !finished ? 'pointer' : 'default', transition: 'fill 0.25s ease' }}
                  onClick={() => {
                    if (movedRef.current) return; // that was a drag or pinch, not a click
                    if (knownCountry) guessCountry(knownCountry.id);
                  }}
                >
                  <title>{knownCountry ? knownCountry.name : feat.properties?.name || ''}</title>
                </path>
              );
            })}
            {/* Render dots for microstates without polygons (kept the same size on screen at any zoom) */}
            {guesses
              .filter((g) => !g.country.hasPoly)
              .map((g) => {
                const coords = projection([g.country.lng, g.country.lat]);
                if (!coords) return null;
                return (
                  <circle
                    key={g.country.id}
                    cx={coords[0]}
                    cy={coords[1]}
                    r={5 / view.k}
                    fill={closenessToColor(g.closeness, g.won)}
                    stroke="#fff"
                    strokeWidth={1 / view.k}
                  />
                );
              })}
          </g>
        </svg>

        <div style={{ position: 'absolute', top: 10, right: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button type="button" className="btn btn-secondary" style={{ padding: 7 }} aria-label="Zoom in" title="Zoom in" onClick={() => zoomBy(1.6)}>
            <ZoomIn size={18} />
          </button>
          <button type="button" className="btn btn-secondary" style={{ padding: 7 }} aria-label="Zoom out" title="Zoom out" disabled={!isZoomed} onClick={() => zoomBy(1 / 1.6)}>
            <ZoomOut size={18} />
          </button>
          <button type="button" className="btn btn-secondary" style={{ padding: 7 }} aria-label="Show the whole world" title="Show the whole world" disabled={!isZoomed} onClick={() => setView(INITIAL_VIEW)}>
            <Maximize size={18} />
          </button>
        </div>
        <div style={{ position: 'absolute', left: 10, bottom: 8, fontSize: '0.72rem', color: 'var(--text-muted)', pointerEvents: 'none' }}>
          Scroll or pinch to zoom • drag to move
        </div>
      </div>

      {!finished ? (
        <div style={{ position: 'relative', marginBottom: 14 }}>
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: 42 }}
              placeholder="Type a country name (or click directly on the map)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {filteredCountries.length > 0 && (
            <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20, background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 12, marginTop: 4, overflow: 'hidden', boxShadow: '0 14px 30px rgba(0,0,0,0.5)' }}>
              {filteredCountries.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => guessCountry(c.id)}
                  style={{ width: '100%', textAlign: 'left', padding: '10px 14px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border)', color: 'var(--text)', cursor: 'pointer', display: 'flex', justifyContent: 'space-between' }}
                >
                  <span>{c.name}</span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>{c.region}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div style={{ background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.4)', borderRadius: 14, padding: 18, marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#4ade80', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Globe size={18} /> Found {finished.target.name}! ({guesses.length} guesses)
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>
                Wrong guesses: {guesses.length - 1} (-{(guesses.length - 1) * 3} pts)
              </div>
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#4ade80' }}>
              +{finished.score} / 100
            </div>
          </div>
          <button className="btn btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={() => onComplete(finished)}>
            <CheckCircle2 size={18} /> Continue to Next Trivia
          </button>
        </div>
      )}

      {/* Recent Guesses List */}
      {guesses.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {guesses.slice(0, 12).map((g) => (
            <div
              key={g.country.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 12px',
                borderRadius: 10,
                background: 'var(--bg-card)',
                border: `1px solid ${closenessToColor(g.closeness, g.won)}`,
                fontSize: '0.85rem',
              }}
            >
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: closenessToColor(g.closeness, g.won) }} />
              <strong>{g.country.name}</strong>
              <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                {g.won ? 'MATCH!' : `${g.distanceKm.toLocaleString()} km ${g.bearing}`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}