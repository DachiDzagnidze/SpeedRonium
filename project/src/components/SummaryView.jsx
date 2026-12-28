import { useEffect, useRef, useState } from 'react';
import PixelIcon from './ui/PixelIcon';
import { Rank } from './ui/ui';
import { reducedMotion } from '../effects/fx';
import { burstFrom } from '../effects/front';
import { api } from '../utils/api';
import { BASE_SCORE, GAME_META, formatTime } from '../utils/scoring';
import { REGIONS, getSettings, saveSettings } from '../utils/settings';
import LeaderboardPanel from './LeaderboardPanel';

const VERDICT = {
  'S+': 'Time itself is impressed.',
  S: 'A superb run.',
  A: 'A strong run.',
  B: 'A solid run.',
  C: 'You crossed the line.',
  D: 'The clock won this one.',
  F: 'The clock won this one.',
};

// Rolls the number up from zero like an arcade score screen.
function useCountUp(target) {
  const [shown, setShown] = useState(() => (reducedMotion() ? target : 0));
  useEffect(() => {
    if (reducedMotion()) return undefined;
    let step = 0;
    const id = setInterval(() => {
      step += 1;
      setShown(Math.round((target * step) / 24));
      if (step >= 24) clearInterval(id);
    }, 45);
    return () => clearInterval(id);
  }, [target]);
  return shown;
}

const signed = (n) => (n < 0 ? `−${-n}` : `+${n}`);

// The best this player has done in one game, starred when this run set it.
function GameBest({ net, skipped, before }) {
  if (!skipped && (before === undefined || net > before)) return <span className="is-best"><PixelIcon name="star" size={16} />{signed(net)}</span>;
  return before === undefined ? '–' : signed(before);
}

// How this run compares with the best one saved in this browser.
function bestLine(outcome, score) {
  const best = outcome?.before.best;
  if (!best) return score > 0 ? 'Your first finished run. This is the score to beat.' : 'Score a point next time to set your first record.';
  if (outcome.isBest) return score === best.score ? 'Same score as your best run, but faster.' : `That beats your old best of ${best.score}.`;
  return score === best.score ? 'You matched your best score.' : `${best.score - score} points short of your best, ${best.score}.`;
}

export default function SummaryView({ results, totalScore, totalTimeSec, totalRank, outcome, onPlayAgain }) {
  const [playerName, setPlayerName] = useState(() => getSettings().name);
  const [region, setRegion] = useState(() => getSettings().region);
  const [submittedPos, setSubmittedPos] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const shownScore = useCountUp(totalScore);
  const earned = results.reduce((s, r) => s + r.earned, 0);
  const lost = results.reduce((s, r) => s + r.timePenalty, 0);
  const [copied, setCopied] = useState('');
  const rankRef = useRef(null);
  const record = Boolean(outcome?.isBest && outcome.before.best);

  // The rank lands like a rubber stamp.
  useEffect(() => {
    const timer = setTimeout(() => burstFrom(rankRef.current, { count: record ? 90 : 44, spots: 8, speed: 80, lift: 36, life: 0.9, colors: ['#ffcf3f', '#fdf3dc', '#ff6259', '#58c7f3'] }), 380);
    return () => clearTimeout(timer);
  }, [record]);

  async function copyResult() {
    const games = results.map((r) => `${GAME_META[r.gameId].name} ${r.rank}`).join(', ');
    try {
      await navigator.clipboard.writeText(`Chrono Trivia: ${totalScore} of 1000, rank ${totalRank}, ${formatTime(totalTimeSec)}\n${games}`);
      setCopied('Copied');
    } catch {
      setCopied('Copy blocked');
    }
    setTimeout(() => setCopied(''), 1800);
  }

  async function handleSubmitScore(e) {
    e.preventDefault();
    if (!playerName.trim() || submitting || submittedPos) return;
    setSubmitting(true);
    setError('');
    try {
      const gamesMap = {};
      for (const r of results) gamesMap[r.gameId] = r.rank;

      const data = await api('/api/leaderboard', { playerName: playerName.trim(), region, totalScore, totalTimeSec, games: gamesMap });
      saveSettings({ name: playerName.trim(), region }); // next time they are already filled in
      setSubmittedPos(data.position);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="summary">
      <section className="summary__top">
        <div className="summary__score">
          <span className="summary__stamp" ref={rankRef}><Rank rank={totalRank} big /></span>
          <div>
            {record && <strong className="summary__record"><PixelIcon name="star" size={26} /> New record!</strong>}
            <h1>{shownScore}<span> of 1000</span></h1>
            <p>{VERDICT[totalRank]} {formatTime(totalTimeSec)} on the clock.<br />{bestLine(outcome, totalScore)}</p>
          </div>
        </div>
        <div className="summary__actions">
          <button className="btn btn--go btn--huge" type="button" onClick={onPlayAgain}>
            <PixelIcon name="again" size={22} /> Run again
          </button>
          <button className="btn" type="button" onClick={copyResult}>
            <PixelIcon name="copy" size={18} /> <span role="status">{copied || 'Copy result'}</span>
          </button>
        </div>
      </section>

      <div className="summary__gap" />

      <section className="summary__cols">
        <div className="panel splits">
          <h2>Your splits</h2>
          <table>
            <thead>
              <tr><th>Game</th><th>Time</th><th>Points</th><th>Best</th><th>Rank</th></tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.gameId}>
                  <td><PixelIcon name={r.gameId} size={22} /> {GAME_META[r.gameId].name}</td>
                  <td>{r.timedOut ? 'Time’s up' : r.skipped ? 'Skipped' : formatTime(r.timeSec)}</td>
                  <td className={r.earned - r.timePenalty < 0 ? 'is-down' : 'is-up'}>
                    {signed(r.earned - r.timePenalty)}
                  </td>
                  <td><GameBest net={r.earned - r.timePenalty} skipped={r.skipped} before={outcome?.before.games[r.gameId]} /></td>
                  <td><Rank rank={r.rank} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="splits__sum">Start {BASE_SCORE} + won {earned} − lost {lost} = <strong>{totalScore}</strong></p>

          {!submittedPos ? (
            <form className="sign" onSubmit={handleSubmitScore}>
              <h3>Sign the leaderboard</h3>
              <div className="sign__row">
                <input
                  type="text"
                  className="input"
                  placeholder="Nickname"
                  aria-label="Nickname"
                  value={playerName}
                  maxLength={24}
                  onChange={(e) => setPlayerName(e.target.value)}
                />
                <select className="input" aria-label="Region" value={region} onChange={(e) => setRegion(e.target.value)}>
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <button className="btn btn--go" type="submit" disabled={submitting || !playerName.trim()}>
                  {submitting ? 'Saving…' : 'Save score'}
                </button>
              </div>
            </form>
          ) : (
            <p className="notice notice--good" role="status">Score saved. You are number {submittedPos} in the world.</p>
          )}
          {error && <p className="notice notice--bad" role="alert">{error}</p>}
        </div>

        <LeaderboardPanel refreshKey={refreshKey} defaultRegion={region} />
      </section>
    </main>
  );
}
