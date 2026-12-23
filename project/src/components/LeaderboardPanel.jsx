import { useEffect, useState } from 'react';
import { Globe, MapPin, Trophy } from 'lucide-react';
import { formatTime, getRankColorClass } from '../utils/scoring';

const REGIONS = ['Georgia', 'Europe', 'North America', 'Asia', 'South America', 'Africa', 'Oceania'];

export default function LeaderboardPanel({ refreshKey = 0, defaultRegion = 'Georgia' }) {
  const [scope, setScope] = useState('global');
  const [region, setRegion] = useState(defaultRegion);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ scope, region });
    fetch(`/api/leaderboard?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (active) setEntries(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setEntries([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [scope, region, refreshKey]);

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Trophy size={22} color="#fbbf24" />
          <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Leaderboard</h3>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn ${scope === 'global' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '7px 14px', fontSize: '0.85rem' }}
            onClick={() => setScope('global')}
          >
            <Globe size={15} /> Global
          </button>
          <button
            type="button"
            className={`btn ${scope === 'regional' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '7px 14px', fontSize: '0.85rem' }}
            onClick={() => setScope('regional')}
          >
            <MapPin size={15} /> Regional
          </button>

          {scope === 'regional' && (
            <select
              className="input"
              style={{ width: 'auto', padding: '7px 12px', fontSize: '0.85rem' }}
              value={region}
              onChange={(e) => setRegion(e.target.value)}
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {loading ? (
        <p style={{ color: 'var(--text-muted)' }}>Loading rankings...</p>
      ) : entries.length === 0 ? (
        <p style={{ color: 'var(--text-muted)' }}>No entries yet for {scope === 'regional' ? region : 'Global'}.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.92rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '10px 8px' }}>#</th>
                <th style={{ padding: '10px 8px' }}>Player</th>
                <th style={{ padding: '10px 8px' }}>Region</th>
                <th style={{ padding: '10px 8px' }}>Rank</th>
                <th style={{ padding: '10px 8px' }}>Time</th>
                <th style={{ padding: '10px 8px', textAlign: 'right' }}>Score</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, idx) => (
                <tr key={entry.id} style={{ borderBottom: '1px solid rgba(148,163,184,0.08)' }}>
                  <td style={{ padding: '11px 8px', fontFamily: 'var(--font-mono)', fontWeight: 700, color: idx === 0 ? '#fbbf24' : 'var(--text-muted)' }}>
                    N{idx + 1}
                  </td>
                  <td style={{ padding: '11px 8px', fontWeight: 700 }}>{entry.playerName}</td>
                  <td style={{ padding: '11px 8px', color: 'var(--text-muted)' }}>{entry.region}</td>
                  <td style={{ padding: '11px 8px' }}>
                    <span className={`rank-badge ${getRankColorClass(entry.totalRank)}`}>{entry.totalRank}</span>
                  </td>
                  <td style={{ padding: '11px 8px', fontFamily: 'var(--font-mono)' }}>{formatTime(entry.totalTimeSec)}</td>
                  <td style={{ padding: '11px 8px', fontFamily: 'var(--font-mono)', fontWeight: 700, textAlign: 'right' }}>
                    {entry.totalScore}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
