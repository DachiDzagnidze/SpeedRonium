import { useEffect, useState, useCallback } from 'react';
import { SkipForward, CheckCircle2, Delete } from 'lucide-react';

const KEY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

const WORDLE_ATTEMPT_SCORES = [300, 300, 200, 150, 100, 50];
const MAX_TIMER_SCORE = 200;

export default function WordleGame({ runId, wordleData, onComplete, onSkip }) {
  const [guesses, setGuesses] = useState([]); // [{ word, result }]
  const [current, setCurrent] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [finished, setFinished] = useState(null); // { won, target, attemptScore }

  useEffect(() => {
    if (finished) return;
    const id = setInterval(() => {
      setElapsed((t) => t + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [finished]);

  const keyStates = {};
  const priority = { correct: 3, present: 2, absent: 1 };
  for (const g of guesses) {
    g.word.split('').forEach((ch, idx) => {
      const st = g.result[idx];
      if (!keyStates[ch] || priority[st] > priority[keyStates[ch]]) {
        keyStates[ch] = st;
      }
    });
  }

  const submitGuess = useCallback(async () => {
    if (finished || submitting) return;
    if (current.length !== 5) {
      setError('Word must be 5 letters');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const attemptNum = guesses.length + 1;
      const res = await fetch('/api/wordle/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId, guess: current, attempt: attemptNum }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid word');
        setSubmitting(false);
        return;
      }

      const nextGuesses = [...guesses, { word: data.guess, result: data.result }];
      setGuesses(nextGuesses);
      setCurrent('');

      if (data.won) {
        const attemptScore = WORDLE_ATTEMPT_SCORES[nextGuesses.length - 1] ?? 50;
        setFinished({ won: true, target: data.target, attemptScore });
      } else if (nextGuesses.length >= 6) {
        setFinished({ won: false, target: data.target, attemptScore: 0 });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }, [current, finished, guesses, runId, submitting]);

  const handleKey = useCallback(
    (key) => {
      if (finished || submitting) return;
      setError('');
      if (key === 'ENTER') {
        submitGuess();
      } else if (key === 'BACK' || key === 'BACKSPACE') {
        setCurrent((prev) => prev.slice(0, -1));
      } else if (/^[A-Z]$/.test(key) && current.length < 5) {
        setCurrent((prev) => prev + key);
      }
    },
    [current.length, finished, submitGuess, submitting]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toUpperCase();
      if (k === 'ENTER' || k === 'BACKSPACE' || /^[A-Z]$/.test(k)) {
        e.preventDefault();
        handleKey(k);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKey]);

  const timerScore = Math.max(0, MAX_TIMER_SCORE - elapsed);
  const attemptScore = finished ? finished.attemptScore : 0;
  const rawTotal = attemptScore + timerScore; // max 500 (300 + 200)
  const normalizedGauntletScore = Math.round((rawTotal / 500) * 100);
  const potentialAttemptScore = WORDLE_ATTEMPT_SCORES[Math.min(guesses.length, 5)];

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <span style={{ color: 'var(--accent)', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Wordle • {wordleData.dictionarySize?.toLocaleString() || '10,500'} Words
          </span>
          <h2 style={{ margin: '4px 0 0', fontSize: '1.45rem' }}>Guess the 5-Letter Word (6 Attempts)</h2>
        </div>
        {!finished && (
          <button className="btn btn-skip" onClick={onSkip} type="button">
            <SkipForward size={16} /> Skip (F)
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 10, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
        <span>Word Score: <strong style={{ color: 'var(--text)' }}>{finished ? attemptScore : potentialAttemptScore} / 300</strong></span>
        <span>Timer (-1/s): <strong style={{ color: timerScore < 80 ? '#fb923c' : '#4ade80' }}>{timerScore} / {MAX_TIMER_SCORE}</strong></span>
      </div>

      <div className="wordle-grid">
        {Array.from({ length: 6 }).map((_, r) => {
          const committed = guesses[r];
          const isCurrent = r === guesses.length && !finished;
          const letters = committed
            ? committed.word.split('')
            : isCurrent
            ? current.padEnd(5, ' ').split('')
            : Array(5).fill(' ');

          return (
            <div className="wordle-row" key={r}>
              {letters.map((ch, c) => {
                const state = committed ? committed.result[c] : ch.trim() ? 'filled' : '';
                return (
                  <div className={`wordle-cell ${state}`} key={c}>
                    {ch.trim()}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {error && (
        <div style={{ textAlign: 'center', color: '#f87171', fontWeight: 600, marginBottom: 10 }}>
          {error}
        </div>
      )}

      {!finished ? (
        <div style={{ marginTop: 10 }}>
          {KEY_ROWS.map((row, i) => (
            <div className="kb-row" key={i}>
              {row.map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`kb-key ${keyStates[k] || ''}`}
                  onClick={() => handleKey(k)}
                  style={k.length > 1 ? { minWidth: 58 } : undefined}
                >
                  {k === 'BACK' ? <Delete size={16} /> : k}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div style={{ background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: 14, padding: 18, marginTop: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: finished.won ? '#4ade80' : '#f87171' }}>
                {finished.won ? `Solved in ${guesses.length} / 6 attempts!` : `Out of attempts! Word was ${finished.target}`}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>
                Wordle Total: <strong>{attemptScore}</strong> (Attempt) + <strong>{timerScore}</strong> (Timer) ={' '}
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
    </div>
  );
}
