import { useState } from 'react';
import { Award, RotateCcw, Send } from 'lucide-react';
import { BASE_SCORE, GAME_META, formatTime, getRankColorClass } from '../utils/scoring';
import LeaderboardPanel from './LeaderboardPanel';

const REGIONS = ['Georgia', 'Europe', 'North America', 'Asia', 'South America', 'Africa', 'Oceania'];

export default function SummaryView({ runId, results, totalScore, totalTimeSec, totalRank, onPlayAgain }) {
  const [playerName, setPlayerName] = useState('');
  const [region, setRegion] = useState('Georgia');
  const [submittedPos, setSubmittedPos] = useState(null);
  const [savedEntry, setSavedEntry] = useState(null); // what the server actually saved
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  async function handleSubmitScore(e) {
    e.preventDefault();
    if (!playerName.trim() || submitting || submittedPos) return;
    setSubmitting(true);
    setError('');
    try {
      // We only send WHO is submitting. The server already knows the score and time of this run.
      const res = await fetch('/api/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          runId,
          playerName: playerName.trim(),
          region,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');
      setSubmittedPos(data.position);
      setSavedEntry(data.entry);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
          <div>
            <span style={{ color: 'var(--accent)', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Gauntlet Complete
            </span>
            <h2 style={{ margin: '4px 0 0', fontSize: '1.8rem', display: 'flex', alignItems: 'center', gap: 10 }}>
              <Award size={26} color="#fbbf24" /> Final Statistics
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Total Score / Time</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                {totalScore} <span style={{ color: 'var(--text-muted)', fontSize: '1rem' }}>/ 1000</span> • {formatTime(totalTimeSec)}
              </div>
            </div>
            <span className={`rank-badge ${getRankColorClass(totalRank)}`} style={{ fontSize: '1.35rem', padding: '8px 16px' }}>
              {totalRank}
            </span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12, marginBottom: 20 }}>
          {results.map((r) => (
            <div key={r.gameId} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <strong>{GAME_META[r.gameId].name}</strong>
                <span className={`rank-badge ${getRankColorClass(r.rank)}`}>{r.rank}</span>
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                {r.skipped ? 'Skipped (0 pts)' : `+${r.earned} pts • ${formatTime(r.timeSec)} (-${r.timePenalty}t)`}
              </div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 18 }}>
          Formula: Base {BASE_SCORE} + Trivia Points ({results.reduce((s, r) => s + r.earned, 0)}) − Time Deductions ({results.reduce((s, r) => s + r.timePenalty, 0)}) = <strong>{totalScore}</strong>
        </div>

        {!submittedPos ? (
          <form onSubmit={handleSubmitScore} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              className="input"
              style={{ flex: '1 1 200px' }}
              placeholder="Enter your nickname..."
              value={playerName}
              maxLength={24}
              onChange={(e) => setPlayerName(e.target.value)}
            />
            <select
              className="input"
              style={{ width: 'auto' }}
              value={region}
              onChange={(e) => setRegion(e.target.value)}
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <button className="btn btn-primary" type="submit" disabled={submitting || !playerName.trim()}>
              <Send size={16} /> {submitting ? 'Saving...' : 'Submit to Leaderboard'}
            </button>
          </form>
        ) : (
          <div style={{ padding: '12px 16px', borderRadius: 12, background: 'rgba(34, 197, 94, 0.14)', border: '1px solid rgba(34, 197, 94, 0.4)', color: '#4ade80', fontWeight: 700 }}>
            Saved! You are currently Global Rank N{submittedPos}!
            {savedEntry && savedEntry.totalScore !== totalScore && (
              <div style={{ fontSize: '0.85rem', fontWeight: 600, marginTop: 4 }}>
                Verified score: {savedEntry.totalScore} • {formatTime(savedEntry.totalTimeSec)}
              </div>
            )}
          </div>
        )}
        {error && <p style={{ color: 'var(--red)', marginTop: 8 }}>{error}</p>}

        <button className="btn btn-secondary" style={{ marginTop: 16 }} onClick={onPlayAgain}>
          <RotateCcw size={16} /> Play New Randomized Gauntlet
        </button>
      </div>

      <LeaderboardPanel refreshKey={refreshKey} defaultRegion={region} />
    </div>
  );
}