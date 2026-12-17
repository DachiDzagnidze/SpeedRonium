import { useEffect, useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-50m.json';
import { SkipForward, CheckCircle2, Globe, Search } from 'lucide-react';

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

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function findBestCountryMatch(input, countries, guessedMap) {
  const q = input.trim().toLowerCase();
  if (!q) return null;
  const available = countries.filter((c) => !guessedMap.has(c.id));

  // 1. Exact match
  const exact = available.find((c) => c.name.toLowerCase() === q);
  if (exact) return { country: exact, corrected: false };

  // 2. Prefix match (if unique or very close)
  const prefix = available.filter((c) => c.name.toLowerCase().startsWith(q));
  if (prefix.length === 1) return { country: prefix[0], corrected: true };

  // 3. Fuzzy Levenshtein autocorrect for slight typos
  let best = null;
  let bestDist = Infinity;
  for (const c of available) {
    const name = c.name.toLowerCase();
    const d = levenshtein(q, name);
    const maxAllowed = Math.max(2, Math.floor(name.length * 0.35));
    if (d <= maxAllowed && d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  if (best) return { country: best, corrected: true };

  // 4. Fallback to first substring match
  const sub = available.find((c) => c.name.toLowerCase().includes(q));
  if (sub) return { country: sub, corrected: true };

  return null;
}

const MAX_TRIVIA_SCORE = 300;
const MAX_TIMER_SCORE = 200;

export default function GlobleGame({ runId, onComplete, onSkip }) {
  const [countries, setCountries] = useState([]);
  const [query, setQuery] = useState('');
  const [guesses, setGuesses] = useState([]); // [{ country, won, distanceKm, bearing, closeness }]
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState(null); // { target, triviaScore }
  const [submitting, setSubmitting] = useState(false);
  const [inputNotice, setInputNotice] = useState('');

  useEffect(() => {
    if (finished) return;
    const id = setInterval(() => setElapsed((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [finished]);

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

  const guessedMap = useMemo(() => {
    const m = new Map();
    for (const g of guesses) m.set(g.country.id, g);
    return m;
  }, [guesses]);

  const filteredCountries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const available = countries.filter((c) => !guessedMap.has(c.id));
    const direct = available.filter((c) => c.name.toLowerCase().includes(q));
    if (direct.length > 0) return direct.slice(0, 8);
    // Fuzzy suggestions when there's a slight typo
    return available
      .map((c) => ({ c, d: levenshtein(q, c.name.toLowerCase()) }))
      .filter(({ c, d }) => d <= Math.max(2, Math.floor(c.name.length * 0.35)))
      .sort((a, b) => a.d - b.d)
      .slice(0, 6)
      .map(({ c }) => c);
  }, [countries, guessedMap, query]);

  async function guessCountry(countryId, correctedFrom = null) {
    if (finished || submitting || guessedMap.has(countryId)) return;
    setSubmitting(true);
    setInputNotice('');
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
      if (correctedFrom && data.country?.name) {
        setInputNotice(`Auto-corrected "${correctedFrom}" → ${data.country.name}`);
      }

      if (data.won) {
        const wrongCount = nextGuesses.length - 1;
        const triviaScore = Math.max(0, MAX_TRIVIA_SCORE - wrongCount);
        setFinished({ target: data.country, triviaScore });
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    if (!query.trim() || finished || submitting) return;
    const match = findBestCountryMatch(query, countries, guessedMap);
    if (!match) {
      setInputNotice(`Could not match "${query.trim()}" to an unguessed country.`);
      return;
    }
    guessCountry(match.country.id, match.corrected ? query.trim() : null);
  }

  const wrongCount = finished ? guesses.length - 1 : guesses.length;
  const triviaScore = Math.max(0, MAX_TRIVIA_SCORE - wrongCount);
  const timerScore = Math.max(0, MAX_TIMER_SCORE - elapsed);
  const rawTotal = (finished ? finished.triviaScore : triviaScore) + timerScore;
  const normalizedGauntletScore = Math.round((rawTotal / 500) * 100);

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <span style={{ color: 'var(--accent)', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Globle • {guesses.length} Guesses
          </span>
          <h2 style={{ margin: '4px 0 0', fontSize: '1.4rem' }}>Find the Mystery Country</h2>
        </div>
        {!finished && (
          <button className="btn btn-skip" onClick={onSkip} type="button">
            <SkipForward size={16} /> Skip (F)
          </button>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, fontSize: '0.86rem', color: 'var(--text-muted)', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', gap: 14 }}>
          <span>Trivia (-1/guess): <strong style={{ color: 'var(--text)' }}>{triviaScore} / 300</strong></span>
          <span>Timer (-1/s): <strong style={{ color: timerScore < 80 ? '#fb923c' : '#4ade80' }}>{timerScore} / 200</strong></span>
        </div>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          Far <span style={{ width: 12, height: 9, background: '#fde68a', display: 'inline-block', borderRadius: 2 }} />
          <span style={{ width: 12, height: 9, background: '#f97316', display: 'inline-block', borderRadius: 2 }} />
          <span style={{ width: 12, height: 9, background: '#dc2626', display: 'inline-block', borderRadius: 2 }} /> Hot
        </span>
      </div>

      {/* World Heat-Map (display only, type to guess) */}
      <div style={{ background: '#070b14', border: '1px solid var(--border)', borderRadius: 16, overflow: 'hidden', marginBottom: 16 }}>
        <svg viewBox="0 0 960 500" style={{ width: '100%', height: 'auto', display: 'block' }}>
          {features.map((feat, idx) => {
            const g = feat.id ? guessedMap.get(feat.id) : null;
            const fill = g ? closenessToColor(g.closeness, g.won) : '#1e293b';
            return (
              <path
                key={feat.id || idx}
                d={pathGen(feat)}
                fill={fill}
                stroke="#0f172a"
                strokeWidth={0.6}
                style={{ cursor: 'default', transition: 'fill 0.25s ease' }}
              >
                {g && <title>{g.country.name}</title>}
              </path>
            );
          })}
          {/* Render dots for microstates without polygons */}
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
                  r={5}
                  fill={closenessToColor(g.closeness, g.won)}
                  stroke="#fff"
                  strokeWidth={1}
                />
              );
            })}
        </svg>
      </div>

      {!finished ? (
        <form onSubmit={handleFormSubmit} style={{ position: 'relative', marginBottom: 14 }}>
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: 42 }}
              placeholder="Type a country name & press Enter (typos auto-corrected)..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setInputNotice('');
              }}
            />
          </div>
          {inputNotice && (
            <div style={{ fontSize: '0.84rem', color: '#fbbf24', marginTop: 6 }}>
              {inputNotice}
            </div>
          )}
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
        </form>
      ) : (
        <div style={{ background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.4)', borderRadius: 14, padding: 18, marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#4ade80', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Globe size={18} /> Found {finished.target.name}! ({guesses.length} guesses)
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>
                Globle Total: <strong>{finished.triviaScore}</strong> (Trivia) + <strong>{timerScore}</strong> (Timer) ={' '}
                <strong style={{ color: '#4ade80' }}>{rawTotal} / 500</strong>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Gauntlet</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#4ade80' }}>
                +{normalizedGauntletScore} / 100
              </div>
            </div>
          </div>
          <button className="btn btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={() => onComplete(normalizedGauntletScore)}>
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
