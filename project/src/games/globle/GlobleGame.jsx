import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import PixelIcon from '../../components/ui/PixelIcon';
import Globe3D from './Globe3D';
import { cultureOf } from './culture';
import { Fuse, Stake } from '../../components/ui/Tension';
import { Meter, ResultCard, SkipButton } from '../../components/ui/ui';
import { useDanger } from '../../hooks/useDanger';
import { fx } from '../../effects/fx';
import { api } from '../../utils/api';
import { everySecond } from '../../utils/clock';
import { isTouch } from '../../utils/phone';

function closenessToColor(closeness, won) {
  if (won) return '#4fd17a'; // exact match green
  // Interpolate pale yellow (#fde68a) -> orange (#f97316) -> deep crimson (#dc2626)
  if (closeness >= 0.85) return '#dc2626';
  if (closeness >= 0.7) return '#ef4444';
  if (closeness >= 0.55) return '#f97316';
  if (closeness >= 0.4) return '#fb923c';
  if (closeness >= 0.25) return '#fbbf24';
  return '#fde68a';
}

// Same steps as the colours above.
function heatWord(closeness) {
  if (closeness >= 0.85) return 'Boiling';
  if (closeness >= 0.7) return 'Hot';
  if (closeness >= 0.55) return 'Warm';
  if (closeness >= 0.4) return 'Mild';
  if (closeness >= 0.25) return 'Cold';
  return 'Freezing';
}

const HEAT_STEPS = Array.from({ length: 14 }, (_, i) => (i + 0.5) / 14);

// The newest guess fills the tube; a notch marks the best one so far.
function Thermometer({ latest, previous, best }) {
  const change = latest && previous ? latest.closeness - previous.closeness : 0;
  return (
    <div className={`thermo ${latest ? '' : 'thermo--off'}`}>
      <div className="thermo__tube" aria-hidden="true">
        {HEAT_STEPS.map((c) => (
          <i key={c} style={latest && c <= latest.closeness ? { background: closenessToColor(c, latest.won) } : undefined} />
        ))}
        {best && <b style={{ '--at': best.closeness }} />}
        <span className="thermo__bulb" style={latest && { background: closenessToColor(latest.closeness, latest.won) }} />
      </div>
      <div className="thermo__read" role="status">
        <strong key={latest?.country.id}>{!latest ? 'No reading' : latest.won ? 'Found it!' : heatWord(latest.closeness)}</strong>
        <span>
          {!latest
            ? 'Guess a country first.'
            : latest.won
            ? latest.country.name
            : !previous
            ? 'Follow the arrows on the map.'
            : change > 0.002
            ? 'Warmer than the last'
            : change < -0.002
            ? 'Colder than the last'
            : 'As warm as the last'}
        </span>
      </div>
    </div>
  );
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

function countryMatchesQuery(c, q) {
  if (c.name.toLowerCase() === q) return 'exact';
  if (Array.isArray(c.aliases) && c.aliases.some((a) => a.toLowerCase() === q)) return 'exact';
  return null;
}

function getAllCountryNames(c) {
  return Array.isArray(c.aliases) ? [c.name, ...c.aliases] : [c.name];
}

function findBestCountryMatch(input, countries, guessedMap) {
  const q = input.trim().toLowerCase();
  if (!q) return null;
  const available = countries.filter((c) => !guessedMap.has(c.id));

  // 1. Exact match (name or alias)
  const exact = available.find((c) => countryMatchesQuery(c, q) === 'exact');
  if (exact) return { country: exact, corrected: false };

  // 2. Prefix match (if unique or very close)
  const prefix = available.filter((c) =>
    getAllCountryNames(c).some((n) => n.toLowerCase().startsWith(q))
  );
  if (prefix.length === 1) return { country: prefix[0], corrected: true };

  // 3. Fuzzy Levenshtein autocorrect for slight typos
  let best = null;
  let bestDist = Infinity;
  for (const c of available) {
    for (const rawName of getAllCountryNames(c)) {
      const name = rawName.toLowerCase();
      const d = levenshtein(q, name);
      const maxAllowed = Math.max(2, Math.floor(name.length * 0.35));
      if (d <= maxAllowed && d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
  }
  if (best) return { country: best, corrected: true };

  // 4. Fallback to first substring match
  const sub = available.find((c) =>
    getAllCountryNames(c).some((n) => n.toLowerCase().includes(q))
  );
  if (sub) return { country: sub, corrected: true };

  return null;
}

const MAX_TRIVIA_SCORE = 300;
const MAX_TIMER_SCORE = 200;

export default function GlobleGame({ runId, onComplete, onSkip, onSettled }) {
  const [countries, setCountries] = useState([]);
  const [query, setQuery] = useState('');
  const [guesses, setGuesses] = useState([]); // [{ country, won, distanceKm, bearing, closeness }]
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState(null); // { target, triviaScore }
  const [submitting, setSubmitting] = useState(false);
  const [inputNotice, setInputNotice] = useState('');
  const [arrived, setArrived] = useState(0); // guesses the globe has already rolled to
  const autoSkippedRef = useRef(false);
  const [pictures, setPictures] = useState({}); // country id -> picture of its model
  const globeRef = useRef(null);
  const inputRef = useRef(null);

  useDanger(elapsed, MAX_TIMER_SCORE, !finished);

  useEffect(() => {
    if (finished) onSettled();
  }, [finished, onSettled]);

  useEffect(() => {
    if (finished) return undefined;
    return everySecond(() => setElapsed((t) => Math.min(MAX_TIMER_SCORE, t + 1)));
  }, [finished]);

  const skip = (timedOut) => onSkip(timedOut, { guesses, colorOf: closenessToColor });
  const timeUp = useEffectEvent(() => skip(true));
  useEffect(() => {
    if (finished || autoSkippedRef.current) return;
    if (elapsed >= MAX_TIMER_SCORE) {
      autoSkippedRef.current = true;
      timeUp();
    }
  }, [elapsed, finished]);

  useEffect(() => {
    api('/api/countries').then(setCountries).catch((err) => setInputNotice(err.message));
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
    const direct = available.filter((c) =>
      getAllCountryNames(c).some((n) => n.toLowerCase().includes(q))
    );
    if (direct.length > 0) return direct.slice(0, 8);
    // Fuzzy suggestions when there's a slight typo
    return available
      .map((c) => ({ c, d: Math.min(...getAllCountryNames(c).map((n) => levenshtein(q, n.toLowerCase()))) }))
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
      const data = await api('/api/globle/guess', { runId, countryId });

      const nextGuesses = [data, ...guesses];
      setGuesses(nextGuesses);
      setQuery('');
      if (correctedFrom && data.country?.name) {
        setInputNotice(`Read “${correctedFrom}” as ${data.country.name}`);
      }

      if (data.won) {
        const wrongCount = nextGuesses.length - 1;
        // The clock stops now; the party starts once the globe has rolled there.
        setFinished({ target: data.country, triviaScore: Math.max(0, MAX_TRIVIA_SCORE - wrongCount) });
      }
    } catch (err) {
      setInputNotice(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  // The globe has rolled to a guess: say how warm it is, or celebrate.
  function handleLand(guess, picture) {
    if (picture) setPictures((all) => ({ ...all, [guess.country.id]: picture }));
    // Typing fast lands a guess early, when newer ones are already in the list.
    const at = guesses.findIndex((g) => g.country.id === guess.country.id);
    const order = guesses.length - at;
    setArrived(order);
    if (guess.won) {
      fx(order <= 6 ? 'perfect' : 'correct', {
        title: 'Found it!',
        sub: `${guess.country.name} in ${order} ${order === 1 ? 'guess' : 'guesses'}`,
        points: `+${Math.max(0, MAX_TRIVIA_SCORE - (order - 1))}`,
      });
      return;
    }
    const last = guesses[at + 1];
    const change = last ? guess.closeness - last.closeness : 0;
    const say = guess.closeness >= 0.93 ? 'So close!' : !last ? `${heatWord(guess.closeness)}!` : change > 0.002 ? 'Warmer!' : change < -0.002 ? 'Colder…' : 'Hmm…';
    fx('land', { heat: guess.closeness, say });
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    if (!query.trim() || finished || submitting) return;
    const match = findBestCountryMatch(query, countries, guessedMap);
    if (!match) {
      setInputNotice(`No unguessed country matches “${query.trim()}”`);
      return;
    }
    guessCountry(match.country.id, match.corrected ? query.trim() : null);
  }

  const wrongCount = finished ? guesses.length - 1 : guesses.length;
  const triviaScore = Math.max(0, MAX_TRIVIA_SCORE - wrongCount);
  const timerScore = Math.max(0, MAX_TIMER_SCORE - elapsed);
  const rawTotal = (finished ? finished.triviaScore : triviaScore) + timerScore;
  const normalizedGauntletScore = Math.round((rawTotal / 500) * 100);

  // Never leave a winner waiting: show the result even if the globe did not report back.
  useEffect(() => {
    if (!finished) return undefined;
    const timer = setTimeout(() => setArrived(guesses.length), 5000);
    return () => clearTimeout(timer);
  }, [finished, guesses.length]);

  // Hold back the newest guess until the globe gets there.
  const shown = guesses.slice(Math.max(0, guesses.length - arrived));
  const ranked = [...shown].sort((a, b) => b.won - a.won || a.distanceKm - b.distanceKm);
  const done = finished && arrived >= guesses.length;

  return (
    <div className={`game globle ${done ? 'globle--done' : ''}`}>
      <div className="globle__dials">
        <Fuse left={timerScore} max={MAX_TIMER_SCORE} rate={1} burning={!finished} />
        {!finished && <Stake value={normalizedGauntletScore} />}
        <Meter label="Hunt" value={triviaScore} max={MAX_TRIVIA_SCORE} />
        <Thermometer latest={shown[0]} previous={shown[1]} best={ranked[0]} />
        {!finished && <SkipButton onSkip={() => skip(false)} />}
      </div>

      <Globe3D ref={globeRef} guesses={guesses} countries={countries} colorOf={closenessToColor} onTakeOff={() => fx('roll')} onLand={handleLand} />

      <div className="globle__side">
        {done && (
          <ResultCard
            won
            title={`It was ${finished.target.name}`}
            parts={[['Hunt', finished.triviaScore], ['Time bonus', timerScore]]}
            total={rawTotal}
            max={500}
            gained={normalizedGauntletScore}
            next="Continue"
            onNext={() => onComplete(normalizedGauntletScore)}
          >
            <p className="globle__known">{pictures[finished.target.id] && <img src={pictures[finished.target.id]} alt="" />} <span>Known for {cultureOf(finished.target.id)?.known}</span></p>
          </ResultCard>
        )}
        {ranked.length > 0 ? (
          <div className="trail">
            <h2>{shown.length} {shown.length === 1 ? 'guess' : 'guesses'}, closest first</h2>
            <ol>
              {ranked.map((g) => (
                <li key={g.country.id}>
                  <button type="button" className={g === shown[0] ? 'is-latest' : ''} onClick={() => globeRef.current?.look(g.country)} title={`Show ${g.country.name}`}>
                    <i style={{ background: closenessToColor(g.closeness, g.won) }}>{pictures[g.country.id] && <img src={pictures[g.country.id]} alt="" />}</i>
                    <strong>{g.country.name}</strong>
                    <span>{g.won ? 'Found' : `${g.distanceKm.toLocaleString()} km ${g.bearing ?? ''}`}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <div className="trail trail--empty">
            <h2>Find the hidden country</h2>
            <p>Name any country. A plane flies there, the country turns redder the closer you are, and arrows point the way.</p>
            <p>Stuck? Zoom in and point at a country to see what it is known for.</p>
          </div>
        )}
      </div>

      {!finished && (
        <form className="hunt" onSubmit={handleFormSubmit}>
          <div className="hunt__field">
            <PixelIcon name="search" size={22} />
            <input
              ref={inputRef}
              type="text"
              autoFocus={!isTouch()}
              autoComplete="off"
              aria-label="Country name"
              placeholder="Type a country"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setInputNotice('');
                fx('key');
              }}
            />
          </div>
          <button className="btn btn--go" type="submit" disabled={submitting || !query.trim()} onMouseDown={(e) => e.preventDefault()}>Guess</button>
          {filteredCountries.length > 0 && (
            <div className="hunt__list">
              {filteredCountries.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()} // the box keeps the focus, and a phone its keyboard
                  onClick={() => {
                    guessCountry(c.id);
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                >
                  <span>{c.name}</span>
                  <span>{c.region}</span>
                </button>
              ))}
            </div>
          )}
          {inputNotice && <p className="notice notice--warn" role="status">{inputNotice}</p>}
        </form>
      )}
    </div>
  );
}
