import { useEffect, useState } from 'react';
import { Rank } from './ui/ui';
import { api } from '../utils/api';
import { usePlayer } from '../utils/player';
import { formatTime } from '../utils/scoring';
import { REGIONS } from '../utils/settings';

/** `onAccount` opens the account window. */
export default function LeaderboardPanel({ refreshKey = 0, defaultRegion = 'Georgia', onAccount }) {
  const player = usePlayer();
  const [scope, setScope] = useState('global');
  const [region, setRegion] = useState(defaultRegion);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ scope, region });
    api(`/api/leaderboard?${params.toString()}`)
      .then((data) => {
        if (!active) return;
        setEntries(data);
        setError('');
      })
      .catch((err) => active && setError(err.message))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [scope, region, refreshKey, player?.name]);

  return (
    <div className="panel board">
      <div className="board__head">
        <h2>Leaderboard</h2>
        <div className="board__tabs">
          <button type="button" className="tab" aria-pressed={scope === 'global'} onClick={() => setScope('global')}>World</button>
          <button type="button" className="tab" aria-pressed={scope === 'regional'} onClick={() => setScope('regional')}>Region</button>
          {scope === 'regional' && (
            <select className="input" aria-label="Region" value={region} onChange={(e) => setRegion(e.target.value)}>
              {REGIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {loading ? (
        <p>Loading scores…</p>
      ) : error ? (
        <p className="notice notice--bad">{error}</p>
      ) : entries.length === 0 ? (
        <p>No scores {scope === 'regional' ? `from ${region} ` : ''}yet. Finish a run to be the first.</p>
      ) : (
        <div className="board__scroll">
          <table>
            <thead>
              <tr><th>Place</th><th>Player</th><th>Region</th><th>Time</th><th>Score</th><th>Rank</th></tr>
            </thead>
            <tbody>
              {entries.map((entry, idx) => (
                <tr key={entry.id} className={`${idx < 3 ? `place-${idx + 1}` : ''} ${entry.playerName === player?.name ? 'is-me' : ''}`}>
                  <td>{idx + 1}</td>
                  <td>{entry.playerName}{entry.playerName === player?.name && <span className="board__you">you</span>}</td>
                  <td>{entry.region}</td>
                  <td>{formatTime(entry.totalTimeSec)}</td>
                  <td><strong>{entry.totalScore}</strong></td>
                  <td><Rank rank={entry.totalRank} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {player?.best && <p className="board__me">Your best: {player.best.score}, number {player.best.place} in the world</p>}
      {player === null && (
        <div className="board__me">
          <p>Sign up to get your own name on this board.</p>
          <button type="button" className="tab" onClick={onAccount}>Sign up or log in</button>
        </div>
      )}
    </div>
  );
}
