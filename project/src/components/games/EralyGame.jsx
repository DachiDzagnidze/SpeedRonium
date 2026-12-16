import { useState } from 'react';
import { Calendar, CheckCircle2, SkipForward } from 'lucide-react';

export default function EralyGame({ runId, eventData, onComplete, onSkip }) {
  const [year, setYear] = useState(1750);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    if (result || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/eraly/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId, year: Number(year) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit');
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <span style={{ color: 'var(--accent)', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Eraly • Historical Year
          </span>
          <h2 style={{ margin: '4px 0 0', fontSize: '1.5rem' }}>{eventData.title}</h2>
        </div>
        {!result && (
          <button className="btn btn-skip" onClick={onSkip} type="button">
            <SkipForward size={16} /> Skip (F)
          </button>
        )}
      </div>

      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 18, marginBottom: 20 }}>
        <p style={{ margin: '0 0 10px', fontSize: '1.04rem', lineHeight: 1.55 }}>{eventData.description}</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          <span>Era: <strong style={{ color: 'var(--text)' }}>{eventData.era}</strong></span>
          <span>•</span>
          <span>Hint: <strong style={{ color: 'var(--accent)' }}>{eventData.hint}</strong></span>
        </div>
      </div>

      {!result ? (
        <form onSubmit={handleSubmit}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 14, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                Select Year (1 – 2026)
              </label>
              <input
                type="range"
                min={1}
                max={2026}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--accent)' }}
              />
            </div>
            <div style={{ width: 130 }}>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                Exact Year
              </label>
              <input
                type="number"
                className="input"
                min={1}
                max={2026}
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
            </div>
          </div>

          {error && <p style={{ color: 'var(--red)', fontSize: '0.9rem' }}>{error}</p>}

          <button className="btn btn-primary" type="submit" disabled={submitting} style={{ width: '100%', padding: '13px 20px' }}>
            <Calendar size={18} /> {submitting ? 'Checking...' : `Lock In Year ${year}`}
          </button>
        </form>
      ) : (
        <div style={{ background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: 14, padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Your Guess: <strong>{result.guessedYear}</strong> • Actual Year: <strong style={{ color: '#4ade80' }}>{result.actualYear}</strong>
              </div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, marginTop: 4 }}>
                {result.diff === 0
                  ? 'Exact Bullseye! 0 years off!'
                  : `${result.diff} years ${result.guessedYear < result.actualYear ? 'too early' : 'too late'}`}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Earned Score</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#4ade80' }}>
                +{result.score} / 100
              </div>
            </div>
          </div>
          <button
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 16 }}
            onClick={() => onComplete(result.score)}
          >
            <CheckCircle2 size={18} /> Continue to Next Trivia
          </button>
        </div>
      )}
    </div>
  );
}
