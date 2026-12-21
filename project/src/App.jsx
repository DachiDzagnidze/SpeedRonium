import { useEffect, useRef, useState } from 'react';
import { Flame, Play, ShieldAlert, Timer, Zap } from 'lucide-react';
import {
  BASE_SCORE,
  GAME_META,
  computeGameRank,
  computeTotalRank,
  formatTime,
  getRankColorClass,
  getTensionStage,
} from './utils/scoring';
import EralyGame from './components/games/EralyGame';
import WordleGame from './components/games/WordleGame';
import ChessGame from './components/games/ChessGame';
import WikiTriviaGame from './components/games/WikiTriviaGame';
import GlobleGame from './components/games/GlobleGame';
import SummaryView from './components/SummaryView';
import LeaderboardPanel from './components/LeaderboardPanel';

export default function App() {
  const [phase, setPhase] = useState('home'); // 'home' | 'playing' | 'summary'
  const [runData, setRunData] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [results, setResults] = useState([]); // [{ gameId, earned, timeSec, timePenalty, rank, skipped }]
  const [gameSeconds, setGameSeconds] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const advancingRef = useRef(false); // stops double-clicks from sending two "next" requests

  // Active stopwatch during gameplay (display only, the SERVER keeps the real clock)
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = setInterval(() => {
      setGameSeconds((s) => s + 1);
      setTotalSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [phase, currentIdx]);

  async function startNewRun() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/run/new');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start run');
      setRunData(data);
      setCurrentIdx(0);
      setResults([]);
      setGameSeconds(0);
      setTotalSeconds(0);
      setPhase('playing');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const currentGameId = runData?.gameOrder?.[currentIdx] || null;
  const currentMeta = currentGameId ? GAME_META[currentGameId] : null;

  // Live score (an estimate for the HUD; the final score is calculated by the server)
  const completedEarned = results.reduce((sum, r) => sum + r.earned, 0);
  const completedTimePenalty = results.reduce((sum, r) => sum + r.timePenalty, 0);
  const activeTimePenalty = currentMeta ? gameSeconds * currentMeta.timeRate : 0;
  const liveScore = Math.max(
    0,
    Math.min(1000, BASE_SCORE + completedEarned - completedTimePenalty - activeTimePenalty)
  );
  const liveRank = computeTotalRank(liveScore);
  const tension = getTensionStage(gameSeconds);

  // Called when a game ends.
  //  - finished game: `result` is what the server sent back ({ score, timeSec, timePenalty, ... })
  //  - skipped game:  `result` is null and skipped is true
  // We tell the server first (it starts the next game's clock), then update the screen.
  async function recordAndAdvance(result, skipped = false) {
    if (advancingRef.current) return;
    advancingRef.current = true;
    setError('');
    try {
      const res = await fetch(skipped ? '/api/run/skip' : '/api/run/next', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId: runData.runId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not move to the next game');

      const earned = skipped ? 0 : result.score;
      const entry = {
        gameId: currentGameId,
        earned,
        timeSec: skipped ? gameSeconds : result.timeSec,
        timePenalty: skipped ? 0 : result.timePenalty,
        rank: computeGameRank(earned, skipped),
        skipped,
      };
      setResults([...results, entry]);
      setGameSeconds(0);

      if (currentIdx + 1 >= runData.gameOrder.length) {
        setPhase('summary');
      } else {
        setCurrentIdx((i) => i + 1);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      advancingRef.current = false;
    }
  }

  const finalTotalScore = Math.max(
    0,
    Math.min(1000, BASE_SCORE + completedEarned - completedTimePenalty)
  );
  const finalTotalRank = computeTotalRank(finalTotalScore);

  return (
    <div className="app-shell">
      {/* Top HUD */}
      <header className="hud-bar">
        <div className="brand-title" style={{ cursor: 'pointer' }} onClick={() => setPhase('home')}>
          <Zap size={22} color="#38bdf8" />
          <span>CHRONO TRIVIA</span>
          <span style={{ fontSize: '0.72rem', background: 'rgba(56,189,248,0.15)', color: '#38bdf8', padding: '2px 8px', borderRadius: 6 }}>
            DAILY GAUNTLET
          </span>
        </div>

        {phase === 'playing' && (
          <div className="hud-stats">
            <div className="stat-pill">
              <span className="stat-label">Score</span>
              <strong>{liveScore}</strong>
              <span className={`rank-badge ${getRankColorClass(liveRank)}`}>{liveRank}</span>
            </div>

            <div className={`tension-timer tension-${tension}`}>
              {tension === 'critical' ? <ShieldAlert size={18} /> : tension === 'urgent' ? <Flame size={18} /> : <Timer size={18} />}
              <span>{formatTime(gameSeconds)}</span>
              <span style={{ fontSize: '0.72rem', opacity: 0.85 }}>
                (-{currentMeta?.timeRate}/s)
              </span>
            </div>

            <div className="stat-pill">
              <span className="stat-label">Total</span>
              <span>{formatTime(totalSeconds)}</span>
            </div>
          </div>
        )}
      </header>

      {/* Home Screen */}
      {phase === 'home' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div className="panel" style={{ textAlign: 'center', padding: '38px 24px' }}>
            <h1 style={{ margin: '0 0 10px', fontSize: 'clamp(1.8rem, 4vw, 2.7rem)', letterSpacing: '-0.03em' }}>
              5 Trivia Games. 1 Ticking Clock.
            </h1>
            <p style={{ margin: '0 auto 24px', maxWidth: 640, color: 'var(--text-muted)', fontSize: '1.02rem', lineHeight: 1.6 }}>
              Start with <strong>500 points</strong>. Earn up to <strong>+100</strong> in each randomized trivia
              (Eraly, Wordle, Chess Mate, WikiTrivia, Globle) while racing the tension timer to reach{' '}
              <strong>S+ (950–1000)</strong>!
            </p>

            {error && <p style={{ color: 'var(--red)', marginBottom: 14 }}>{error}</p>}

            <button className="btn btn-primary" style={{ padding: '14px 32px', fontSize: '1.05rem' }} onClick={startNewRun} disabled={loading}>
              <Play size={20} /> {loading ? 'Shuffling Gauntlet...' : 'Start Randomized Gauntlet'}
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginTop: 28, textAlign: 'left' }}>
              {Object.values(GAME_META).map((g) => (
                <div key={g.id} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 14 }}>
                  <div style={{ fontWeight: 700, marginBottom: 3 }}>{g.name}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 6 }}>{g.subtitle}</div>
                  <div style={{ fontSize: '0.76rem', fontFamily: 'var(--font-mono)', color: '#fbbf24' }}>{g.penaltyLabel}</div>
                </div>
              ))}
            </div>
          </div>

          <LeaderboardPanel />
        </div>
      )}

      {/* Playing Screen */}
      {phase === 'playing' && runData && (
        <div>
          <div className="gauntlet-stepper">
            {runData.gameOrder.map((gId, idx) => {
              const doneRes = results[idx];
              const isActive = idx === currentIdx;
              return (
                <div key={gId} className={`step-chip ${isActive ? 'active' : ''} ${doneRes ? 'done' : ''}`}>
                  <span>{idx + 1}. {GAME_META[gId].name}</span>
                  {doneRes ? (
                    <span className={`rank-badge ${getRankColorClass(doneRes.rank)}`} style={{ minWidth: 28, padding: '2px 6px', fontSize: '0.75rem' }}>
                      {doneRes.rank}
                    </span>
                  ) : isActive ? (
                    <span style={{ fontSize: '0.75rem', color: 'var(--accent)', fontWeight: 700 }}>LIVE</span>
                  ) : null}
                </div>
              );
            })}
          </div>

          {error && <p style={{ color: 'var(--red)', margin: '0 0 12px' }}>{error}</p>}

          {currentGameId === 'eraly' && (
            <EralyGame
              runId={runData.runId}
              eventData={runData.eraly}
              onComplete={(result) => recordAndAdvance(result, false)}
              onSkip={() => recordAndAdvance(null, true)}
            />
          )}
          {currentGameId === 'wordle' && (
            <WordleGame
              runId={runData.runId}
              wordleData={runData.wordle}
              onComplete={(result) => recordAndAdvance(result, false)}
              onSkip={() => recordAndAdvance(null, true)}
            />
          )}
          {currentGameId === 'chess' && (
            <ChessGame
              runId={runData.runId}
              chessData={runData.chess}
              onComplete={(result) => recordAndAdvance(result, false)}
              onSkip={() => recordAndAdvance(null, true)}
            />
          )}
          {currentGameId === 'wikitrivia' && (
            <WikiTriviaGame
              runId={runData.runId}
              wikiData={runData.wikitrivia}
              onComplete={(result) => recordAndAdvance(result, false)}
              onSkip={() => recordAndAdvance(null, true)}
            />
          )}
          {currentGameId === 'globle' && (
            <GlobleGame
              runId={runData.runId}
              onComplete={(result) => recordAndAdvance(result, false)}
              onSkip={() => recordAndAdvance(null, true)}
            />
          )}
        </div>
      )}

      {/* Summary Screen */}
      {phase === 'summary' && (
        <SummaryView
          runId={runData.runId}
          results={results}
          totalScore={finalTotalScore}
          totalTimeSec={results.reduce((s, r) => s + r.timeSec, 0)}
          totalRank={finalTotalRank}
          onPlayAgain={startNewRun}
        />
      )}
    </div>
  );
}