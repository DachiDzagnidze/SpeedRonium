import { useEffect, useEffectEvent, useRef, useState } from 'react';
import PixelIcon from './ui/PixelIcon';
import { Rank } from './ui/ui';
import { reducedMotion } from '../effects/fx';
import { burstFrom } from '../effects/front';
import { saveScore, usePlayer } from '../utils/player';
import { BASE_SCORE, GAME_META, formatTime } from '../utils/scoring';
import { useSettings } from '../utils/settings';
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

// What became of this run on the leaderboard.
function savedLine({ score, timeSec }, best, shown) {
  const counted = score < shown ? ` The server counted ${score} points for this run.` : '';
  if (score === best.score && timeSec === best.timeSec) return `Score saved. You are number ${best.place} in the world.${counted}`;
  return `Your best run stays on the board: ${best.score} points, number ${best.place} in the world.${counted}`;
}

export default function SummaryView({ runId, results, totalScore, totalTimeSec, totalRank, outcome, onPlayAgain, onAccount }) {
  const player = usePlayer();
  const { region } = useSettings();
  const [result, setResult] = useState(null); // null while saving, then { saved: { score, timeSec } } as the server counted them, or { error }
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
      await navigator.clipboard.writeText(`Speedronium: ${totalScore} of 1000, rank ${totalRank}, ${formatTime(totalTimeSec)}\n${games}`);
      setCopied('Copied');
    } catch {
      setCopied('Copy blocked');
    }
    setTimeout(() => setCopied(''), 1800);
  }

  const save = useEffectEvent(() => {
    const games = Object.fromEntries(results.map((r) => [r.gameId, r.rank]));
    saveScore({ runId, totalScore, totalTimeSec, games }).then(
      (saved) => setResult({ saved }),
      (err) => setResult(err.status === 401 ? null : { error: err.message }),
    );
  });

  // A player who is logged in has nothing to do. Anybody else can still log in here, and then it is saved too.
  const [attempt, setAttempt] = useState(0);
  const name = player?.name;
  useEffect(() => {
    if (name) save();
  }, [name, attempt]);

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

          {player === null ? (
            <div className="save">
              <button className="btn btn--go" type="button" onClick={onAccount}><PixelIcon name="trophy" size={20} /> Save this score</button>
            </div>
          ) : result?.error ? (
            <div className="save">
              <p className="notice notice--bad" role="alert">{result.error}</p>
              <button className="btn" type="button" onClick={() => { setResult(null); setAttempt((n) => n + 1); }}><PixelIcon name="again" size={18} /> Save again</button>
            </div>
          ) : result && player?.best ? (
            <p className="notice notice--good" role="status">{savedLine(result.saved, player.best, totalScore)}</p>
          ) : (
            <p className="notice" role="status">Saving your score…</p>
          )}
        </div>

        <LeaderboardPanel key={region} refreshKey={result?.saved ? 1 : 0} defaultRegion={region} onAccount={onAccount} />
      </section>
    </main>
  );
}
