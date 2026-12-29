import { useCallback, useEffect, useRef, useState } from 'react';

import {
  BASE_SCORE,
  GAME_META,
  computeGameRank,
  computeTotalRank,
  formatTime,
  getTensionStage,
} from './utils/scoring';
import EralyGame from './games/eraly/EralyGame';
import WordleGame from './games/wordle/WordleGame';
import ChessGame from './games/chess/ChessGame';
import WikiTriviaGame from './games/wikitrivia/WikiTriviaGame';
import GlobleGame from './games/globle/GlobleGame';
import SummaryView from './components/SummaryView';
import LeaderboardPanel from './components/LeaderboardPanel';
import Scene from './scene/Scene';
import FxOverlay from './effects/FxOverlay';
import StageCard from './components/StageCard';
import SettingsDialog from './components/SettingsDialog';
import AccountDialog from './components/AccountDialog';
import ServerTrouble from './components/errors/ServerTrouble';
import Skipped from './components/Skipped';
import TimeUp from './components/TimeUp';
import PixelIcon from './components/ui/PixelIcon';
import FrontFx from './effects/FrontFx';
import GlassFx from './effects/GlassFx';
import Postcard from './components/ui/Postcard';
import { wipe } from './effects/front';
import HeroBubble from './components/HeroBubble';
import RunnerChip from './components/ui/RunnerChip';
import { Combo, ScorePlate } from './components/ui/Hud';
import { Rank } from './components/ui/ui';
import { prepareMaps } from './games/globle/globeLoader';
import { loadPicture } from './games/wikitrivia/pixelate';
import { fx, setStage } from './effects/fx';
import { isMuted, setMuted } from './effects/sfx';
import { loadRecords, saveRun } from './utils/records';
import { api, onServer } from './utils/api';
import { everySecond } from './utils/clock';
import { forgetPlayer, loadPlayer, usePlayer } from './utils/player';
import { useSettings } from './utils/settings';

// Which landscape each game is played in. 'era' follows the year the player picks.
const GAME_WORLD = { eraly: 'era', wordle: 'grove', chess: 'kingdom', wikitrivia: 'museum', globle: 'moon' };
const GAME_PICTURE = { ...GAME_WORLD, eraly: 'edo' };

export default function App() {
  const [phase, setPhase] = useState('home'); // 'home' | 'playing' | 'summary'
  const [runData, setRunData] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [results, setResults] = useState([]); // [{ gameId, earned, timeSec, timePenalty, netScore, rank, skipped }]
  const [gameSeconds, setGameSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [trouble, setTrouble] = useState(null); // 'offline' | 'away' | 'fault' when a run cannot start because of the server
  const [transition, setTransition] = useState(null); // { prev: result | null, nextIdx, recap } while running to the next stage
  const [muted, setMutedState] = useState(isMuted);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accountFor, setAccountFor] = useState(null); // why the account window is open: 'look' | 'save' | 'play' | null
  const player = usePlayer();
  const { region, member } = useSettings();
  const [settled, setSettled] = useState(false); // the current game is decided, so its clock has stopped
  const [records, setRecords] = useState(loadRecords);
  const [server, setServer] = useState('ok'); // 'ok' | 'waiting' for an answer | 'lost' when it no longer knows this run
  const [outcome, setOutcome] = useState(null); // { before, isBest } once a run is over
  const advancingRef = useRef(false);
  const leavingRef = useRef(null); // what comes after the wipe that is running

  const currentGameId = runData?.gameOrder?.[currentIdx] || null;
  const currentMeta = currentGameId ? GAME_META[currentGameId] : null;
  const longest = currentMeta?.maxTimeSec;
  const totalSeconds = results.reduce((sum, r) => sum + r.timeSec, gameSeconds);

  // Active stopwatch during gameplay (stopped between stages and once a game is decided)
  useEffect(() => {
    if (phase !== 'playing' || transition || settled || server === 'lost') return undefined;
    return everySecond(() => {
      // The game's own clock may just have ended it. This second then no longer belongs to anything.
      if (!advancingRef.current) setGameSeconds((s) => Math.min(longest, s + 1));
    });
  }, [phase, currentIdx, longest, server, settled, transition]);

  useEffect(() => onServer((state) => setServer((was) => (state !== 'back' ? state : was === 'lost' ? was : 'ok'))), []);

  useEffect(() => prepareMaps(), []);
  useEffect(() => { loadPlayer(); }, []);

  const handleSettled = useCallback(() => setSettled(true), []);

  async function startNewRun() {
    setLoading(true);
    setError('');
    setTrouble(null);
    try {
      const data = await api('/api/run/new');
      setRunData(data);
      setServer('ok');
      // The pictures for the timeline can travel while other games are played.
      for (const c of [data.wikitrivia.anchor, ...data.wikitrivia.queue]) if (c.image) loadPicture(c.image).catch(() => {});
      setCurrentIdx(0);
      setResults([]);
      setGameSeconds(0);
      setSettled(false);
      setTransition({ prev: null, nextIdx: 0 });
      advancingRef.current = true;
      setPhase('playing');
      window.scrollTo(0, 0);
      fx('start');
    } catch (err) {
      if (err.status === 401) {
        forgetPlayer();
        setAccountFor('play');
      } else if (err.kind) {
        setTrouble(err.kind);
        setPhase('home');
        setTransition(null);
        window.scrollTo(0, 0);
      } else setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Only players with an account can play. While the server has not said yet who this is, starting a run finds it out.
  function pressStart() {
    if (player === null) setAccountFor('play');
    else startNewRun();
  }

  function leaveAccount() {
    setAccountFor(null);
    if (accountFor === 'play') startNewRun();
  }

  // Live score calculation
  const completedEarned = results.reduce((sum, r) => sum + r.earned, 0);
  const completedTimePenalty = results.reduce((sum, r) => sum + r.timePenalty, 0);
  const activeTimePenalty = currentMeta ? gameSeconds * currentMeta.timeRate : 0;
  const liveScore = Math.max(
    0,
    Math.min(1000, BASE_SCORE + completedEarned - completedTimePenalty - activeTimePenalty)
  );
  const liveRank = computeTotalRank(liveScore);
  const tension = settled || !currentMeta ? 'calm' : getTensionStage(gameSeconds, currentMeta.maxTimeSec);

  const recordAndAdvance = useCallback(
    (earned, { skipped = false, timedOut = false, failed = false, recap = null } = {}) => {
      if (!currentGameId || !currentMeta || advancingRef.current) return;
      advancingRef.current = true;
      // Each game represents 100 pts of the 500 starting time-pool; skipping/timeout forfeits that 100-pt share.
      const timePenalty = skipped ? 100 : gameSeconds * currentMeta.timeRate;
      const rank = computeGameRank(earned, skipped);
      const entry = {
        gameId: currentGameId,
        earned: skipped ? 0 : earned,
        timeSec: timedOut ? currentMeta.maxTimeSec : gameSeconds,
        timePenalty,
        rank,
        skipped,
        timedOut,
        failed,
      };
      setResults((prev) => [...prev, entry]);
      setGameSeconds(0);
      setSettled(false);

      setTransition({ prev: entry, nextIdx: currentIdx + 1, recap });
      window.scrollTo(0, 0);
      fx(timedOut ? 'timeout' : skipped ? 'skip' : 'stage');
    },
    [currentGameId, currentIdx, currentMeta, gameSeconds]
  );

  // The answer has been seen: run on to the next stage.
  function leaveAnswer() {
    setTransition((t) => ({ ...t, prev: null }));
    window.scrollTo(0, 0);
    fx('stage');
  }

  // The timer and a key press can both ask to go on. The first one wins, but going home beats both.
  function leaveFor(next) {
    const running = leavingRef.current;
    if (!running || next === showHome) leavingRef.current = next;
    if (running) return;
    wipe(() => {
      const go = leavingRef.current;
      leavingRef.current = null;
      go();
    });
  }

  const finishTransition = () => leaveFor(enterStage);
  const goHome = () => leaveFor(showHome);

  function enterStage() {
    advancingRef.current = false;
    const { nextIdx } = transition;
    setTransition(null);
    if (nextIdx >= runData.gameOrder.length) {
      setOutcome(saveRun(results, finalTotalScore, finalTotalRank, totalSeconds));
      setPhase('summary');
      fx(mood === 'low' ? 'wrong' : 'finish');
    } else {
      setCurrentIdx(nextIdx);
    }
  }

  function showHome() {
    setTrouble(null);
    setServer('ok');
    setTransition(null);
    advancingRef.current = false;
    setSettled(false);
    setRecords(loadRecords());
    setPhase('home');
    fx('home');
    window.scrollTo(0, 0);
  }

  function changeMuted(next) {
    setMuted(next);
    setMutedState(next);
  }

  function toggleSound() {
    changeMuted(!muted);
    if (muted) fx('click');
  }

  function openSettings(e) {
    e.stopPropagation(); // a click anywhere else skips the stage card
    setSettingsOpen(true);
    fx('click');
  }

  const finalTotalScore = Math.max(
    0,
    Math.min(1000, BASE_SCORE + completedEarned - completedTimePenalty)
  );
  const finalTotalRank = computeTotalRank(finalTotalScore);

  // Keep the background in step with where the player is.
  const late = transition?.prev?.timedOut ? transition.prev : null; // still looking at the game the clock won
  const over = late ?? (transition?.recap ? transition.prev : null); // or at the answer of a game that was skipped
  const stageIdx = transition && !over ? transition.nextIdx : currentIdx;
  const stageGame = runData?.gameOrder?.[stageIdx] || null;
  const Answered = late ? TimeUp : Skipped;
  const mood = ['D', 'F'].includes(finalTotalRank) ? 'low' : null;
  useEffect(() => {
    setStage({ preview: null });
    if (trouble) setStage({ world: 'canyon', running: false, mood: null });
    else if (phase === 'home') setStage({ world: 'home', running: true, mood: null });
    else if (phase === 'summary' || !stageGame) setStage({ world: 'finish', running: Boolean(transition), mood });
    else setStage({ world: GAME_WORLD[stageGame], year: 1750, running: Boolean(transition) && !over, mood: late ? 'dazed' : null });
  }, [late, mood, over, phase, stageGame, transition, trouble]);

  useEffect(() => {
    if (phase === 'playing' && !transition && (tension === 'critical' || tension === 'urgent')) fx('tick');
  }, [phase, tension, transition]);

  const gameProps = runData && {
    runId: runData.runId,
    onComplete: (score, won = true) => recordAndAdvance(score, { failed: !won }),
    // `recap` is what the player had so far. The next screen shows it beside the answer. Without one a skip goes straight on.
    onSkip: (timedOut, recap = null) => recordAndAdvance(0, { skipped: true, timedOut, recap }),
    onSettled: handleSettled,
  };

  return (
    <>
      <Scene />
      <HeroBubble />
      <FxOverlay />
      <GlassFx />
      <FrontFx />

      <div className="app">
        <header className="hud">
          <div className="hud__side">
            {(phase !== 'home' || trouble) && (
              <button className="btn btn--icon" type="button" onClick={goHome} title={phase === 'playing' ? 'Quit this run' : 'Home'} aria-label={phase === 'playing' ? 'Quit this run' : 'Home'}>
                <PixelIcon name="home" size={20} />
              </button>
            )}
            {phase !== 'playing' && player !== undefined && (
              <button className={`btn hud__account ${player ? 'is-in' : ''}`} type="button" onClick={() => { setAccountFor('look'); fx('click'); }} aria-haspopup="dialog" title={player ? 'Your account' : 'Sign up or log in'}>
                <PixelIcon name="user" size={20} /> <span>{player ? player.name : member ? 'Log in' : 'Sign up'}</span>
              </button>
            )}
            {phase === 'playing' && (
              <div className={`plate timer timer--${late ? 'critical' : tension}`}>
                <PixelIcon name="clock" size={20} />
                <strong>{formatTime(over ? over.timeSec : gameSeconds)}</strong>
                {stageGame && <span>of {formatTime(GAME_META[stageGame].maxTimeSec)}</span>}
              </div>
            )}
          </div>

          {phase === 'playing' && runData && (
            <ol className="route" aria-label="Stages">
              {runData.gameOrder.map((gId, idx) => {
                const done = results[idx];
                const active = idx === stageIdx;
                return (
                  <li key={gId} className={`${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`} aria-current={active ? 'step' : undefined} title={GAME_META[gId].name}>
                    {done ? <Rank rank={done.rank} /> : <PixelIcon name={gId} size={22} />}
                    <span className="sr-only">{GAME_META[gId].name}</span>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="hud__side hud__side--end">
            {phase === 'playing' && (
              <>
                <Combo />
                <ScorePlate score={liveScore} rank={liveRank} />
              </>
            )}
            <button className="btn btn--icon hud__sound" type="button" onClick={toggleSound} aria-pressed={!muted} title={muted ? 'Turn sound on' : 'Turn sound off'} aria-label="Sound">
              <PixelIcon name={muted ? 'mute' : 'sound'} size={20} />
            </button>
            <button className="btn btn--icon" type="button" onClick={openSettings} title="Settings" aria-label="Settings" aria-haspopup="dialog">
              <PixelIcon name="gear" size={20} />
            </button>
          </div>
        </header>

        {trouble && <ServerTrouble kind={trouble} onRetry={startNewRun} onHome={goHome} />}

        {phase === 'home' && !trouble && (
          <main className="home">
            <section className="home__hero">
              <div className="home__title">
                <h1 className="logo">Speedronium</h1>
                <p className="home__pitch">
                  Five quick games in a shuffled order. Start with 500 points, win up to 100 in each,
                  and beat the clock to reach rank S+.
                </p>
                {error && <p className="notice notice--bad" role="alert">{error}</p>}
              </div>
              <button className="btn btn--go btn--huge" type="button" onClick={pressStart} disabled={loading}>
                <PixelIcon name="play" size={24} /> {loading ? 'Shuffling…' : 'Start run'}
              </button>
              {records.best && (
                <p className="home__best">
                  <PixelIcon name="trophy" size={20} /> Your best run: <strong>{records.best.score}</strong> <Rank rank={records.best.rank} /> in {formatTime(records.best.timeSec)}
                </p>
              )}
              <div className="home__gap" />
              <RunnerChip />
              <ul className="home__games" aria-label="Games in a run">
                {Object.values(GAME_META).map((g) => (
                  <li key={g.id} onPointerEnter={(e) => e.pointerType === 'mouse' && setStage({ preview: GAME_PICTURE[g.id] })} onPointerLeave={() => setStage({ preview: null })}>
                    <Postcard world={GAME_PICTURE[g.id]} />
                    <span className="home__name"><PixelIcon name={g.id} size={24} /> {g.name}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="home__more">
              <LeaderboardPanel key={region} defaultRegion={region} onAccount={() => setAccountFor('look')} />
              <div className="panel rules">
                <h2>How points work</h2>
                {Object.values(GAME_META).map((g) => (
                  <div key={g.id} className="rules__row">
                    <PixelIcon name={g.id} size={30} />
                    <div>
                      <h3>{g.name}</h3>
                      <p>{g.subtitle}</p>
                      <p className="rules__cost">{g.penaltyLabel}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </main>
        )}

        {phase === 'playing' && runData && (
          <main className="play">
            {server === 'lost' ? (
              <section className="panel lost" role="alert">
                <h2>This run is over</h2>
                <p>The game server was restarted and no longer knows it. Your best scores are safe.</p>
                {error && <p className="notice notice--bad">{error}</p>}
                <button className="btn btn--go btn--wide" type="button" onClick={startNewRun} disabled={loading}>
                  <PixelIcon name="again" size={20} /> {loading ? 'Shuffling…' : 'Start a new run'}
                </button>
              </section>
            ) : over ? (
              <Answered
                key={transition.nextIdx}
                entry={over}
                recap={transition.recap}
                runId={runData.runId}
                nextName={GAME_META[runData.gameOrder[transition.nextIdx]]?.name}
                onDone={leaveAnswer}
              />
            ) : transition ? (
              <StageCard
                key={transition.nextIdx}
                prev={transition.prev}
                nextId={stageGame}
                picture={GAME_PICTURE[stageGame] ?? 'finish'}
                stageNo={transition.nextIdx + 1}
                total={runData.gameOrder.length}
                onDone={finishTransition}
              />
            ) : (
              <>
                {currentGameId === 'eraly' && <EralyGame {...gameProps} eventData={runData.eraly} />}
                {currentGameId === 'wordle' && <WordleGame {...gameProps} />}
                {currentGameId === 'chess' && <ChessGame {...gameProps} chessData={runData.chess} />}
                {currentGameId === 'wikitrivia' && <WikiTriviaGame {...gameProps} wikiData={runData.wikitrivia} />}
                {currentGameId === 'globle' && <GlobleGame {...gameProps} />}
              </>
            )}
          </main>
        )}

        {settingsOpen && (
          <SettingsDialog
            playing={phase === 'playing'}
            muted={muted}
            onMute={changeMuted}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {accountFor && (
          <AccountDialog
            then={accountFor === 'look' ? '' : `and ${accountFor}`}
            onDone={leaveAccount}
            onClose={() => setAccountFor(null)}
          />
        )}

        {server === 'waiting' && <p className="notice notice--warn away" role="status">Waiting for the game server…</p>}

        {phase === 'summary' && (
          <SummaryView
            runId={runData.runId}
            results={results}
            totalScore={finalTotalScore}
            totalTimeSec={totalSeconds}
            totalRank={finalTotalRank}
            outcome={outcome}
            onPlayAgain={pressStart}
            onAccount={() => setAccountFor('save')}
          />
        )}
      </div>
    </>
  );
}
