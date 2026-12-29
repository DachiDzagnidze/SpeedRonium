import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import ChessPiece from './ChessPiece';
import { Count, Hearts, NextButton, SkipButton } from '../../components/ui/ui';
import { Fuse, Stake } from '../../components/ui/Tension';
import { useDanger } from '../../hooks/useDanger';
import { useInSight } from '../../hooks/useInSight';
import Wreck from '../../components/ui/Wreck';
import { burstFrom } from '../../effects/front';
import { fx, reducedMotion } from '../../effects/fx';
import { api } from '../../utils/api';
import { everySecond } from '../../utils/clock';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const RATING_ORDER = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'inconsistency',
  'mistake',
  'blunder',
];

const RATING_STYLE = {
  brilliant: { label: 'Brilliant', symbol: '!!', color: '#22d3ee' },
  great: { label: 'Great', symbol: '!', color: '#3b82f6' },
  best: { label: 'Best Move', symbol: '★', color: '#81b64c' },
  excellent: { label: 'Excellent', symbol: '✓', color: '#96bc4b' },
  good: { label: 'Good', symbol: '○', color: '#95b776' },
  inconsistency: { label: 'Inconsistency', symbol: '?!', color: '#f7c045' },
  mistake: { label: 'Mistake', symbol: '?', color: '#e58f2a' },
  blunder: { label: 'Blunder', symbol: '??', color: '#ca3431' },
};
function buildInitialFen(rawFen, setupMove) {
  const c = new Chess(rawFen);
  if (setupMove && setupMove.length >= 4) {
    c.move({
      from: setupMove.slice(0, 2),
      to: setupMove.slice(2, 4),
      promotion: setupMove[4] || undefined,
    });
  }
  return c.fen();
}

function parseUciSquares(uci) {
  if (!uci || uci.length < 4) return null;
  return { from: uci.slice(0, 2), to: uci.slice(2, 4) };
}

const SHARDS = { w: ['#fdf3dc', '#ffffff', '#d8c8b0'], b: ['#4a3a72', '#7a5fa0', '#30264f'] };
const squareAt = (sq) => document.querySelector(`.chess-board [data-sq="${sq}"]`);

export default function ChessGame({ runId, chessData, onComplete, onSkip, onSettled }) {
  const puzzles = useMemo(
    () => (chessData?.puzzles?.length ? chessData.puzzles : chessData?.fen ? [chessData] : []),
    [chessData]
  );
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [puzzleScores, setPuzzleScores] = useState([]);
  const activePuzzle = puzzles[puzzleIdx] || {};

  const initialFen = useMemo(
    () => (activePuzzle.fen ? buildInitialFen(activePuzzle.fen, activePuzzle.setupMove) : new Chess().fen()),
    [activePuzzle.fen, activePuzzle.setupMove]
  );
  const [currentFen, setCurrentFen] = useState(initialFen);
  const [lastMove, setLastMove] = useState(() => parseUciSquares(activePuzzle.setupMove));
  const [selected, setSelected] = useState(null);
  const [attemptsLeft, setAttemptsLeft] = useState(chessData.maxAttempts || 5);
  const [wrongMoves, setWrongMoves] = useState(0);
  const [step, setStep] = useState(0);
  const [waitingOpponent, setWaitingOpponent] = useState(false);
  const [boardShake, setBoardShake] = useState(false);
  const [wrongSquare, setWrongSquare] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [lastAnalysis, setLastAnalysis] = useState(null);
  const [moveBadge, setMoveBadge] = useState(null); // { square, symbol, color, label }
  const [evalInfo, setEvalInfo] = useState(null); // { display, winProbWhite }
  const [puzzleReview, setPuzzleReview] = useState(null); // { accuracy, counts, moves }
  const [finished, setFinished] = useState(null); // { won, score, solution }
  const [elapsed, setElapsed] = useState(0);
  const autoSkippedRef = useRef(false);
  const allPuzzlesDone = Boolean(finished && puzzleIdx + 1 >= puzzles.length);

  // On a phone the result is below the board, so the page goes there, and back up for the next puzzle.
  const resultRef = useRef(null);
  useInSight(resultRef, Boolean(finished));
  useEffect(() => {
    if (!finished) window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [finished]);
  const MAX_CHESS_TIME = 100;

  useDanger(elapsed, MAX_CHESS_TIME, !allPuzzlesDone);
  useEffect(() => {
    if (allPuzzlesDone) onSettled();
  }, [allPuzzlesDone, onSettled]);

  useEffect(() => {
    if (allPuzzlesDone) return undefined;
    return everySecond(() => setElapsed((t) => Math.min(MAX_CHESS_TIME, t + 1)));
  }, [allPuzzlesDone]);

  // Between two puzzles the clock keeps running, so it can also end on one that was not started yet.
  function skip(timedOut) {
    const next = finished ? puzzles[puzzleIdx + 1] : null;
    const fen = next ? buildInitialFen(next.fen, next.setupMove) : currentFen;
    const start = next ? fen : initialFen;
    onSkip(timedOut, {
      puzzleIndex: next ? puzzleIdx + 1 : puzzleIdx,
      fen,
      step: next ? 0 : step,
      solved: puzzleScores.filter((s) => s > 0).length,
      total: puzzles.length,
      flip: new Chess(start).turn() === 'b',
    });
  }
  const timeUp = useEffectEvent(() => skip(true));
  useEffect(() => {
    if (allPuzzlesDone || autoSkippedRef.current) return;
    if (elapsed >= MAX_CHESS_TIME) {
      autoSkippedRef.current = true;
      timeUp();
    }
  }, [allPuzzlesDone, elapsed]);

  const chess = useMemo(() => new Chess(currentFen), [currentFen]);
  const playerColor = useMemo(() => new Chess(initialFen).turn(), [initialFen]);
  const turn = playerColor === 'w' ? 'White' : 'Black';
  const totalMoves = activePuzzle.totalMoves || 1;
  const ranks = playerColor === 'b' ? [...RANKS].reverse() : RANKS;
  const files = playerColor === 'b' ? [...FILES].reverse() : FILES;
  const isInCheck = chess.inCheck();
  const checkedTurn = chess.turn();

  function handleNextPuzzle() {
    const nextIdx = puzzleIdx + 1;
    if (nextIdx >= puzzles.length) return;
    fx('mend'); // a lost puzzle brought the kingdom down
    const nextPuz = puzzles[nextIdx];
    const nextFen = buildInitialFen(nextPuz.fen, nextPuz.setupMove);
    setPuzzleIdx(nextIdx);
    setCurrentFen(nextFen);
    setLastMove(parseUciSquares(nextPuz.setupMove));
    setSelected(null);
    setAttemptsLeft(chessData.maxAttempts || 5);
    setWrongMoves(0);
    setStep(0);
    setWaitingOpponent(false);
    setBoardShake(false);
    setWrongSquare(null);
    setStatusMsg('');
    setLastAnalysis(null);
    setMoveBadge(null);
    setEvalInfo(null);
    setPuzzleReview(null);
    setFinished(null);
  }

  const legalTargets = useMemo(() => {
    if (!selected || finished || waitingOpponent) return new Set();
    const moves = chess.moves({ square: selected, verbose: true });
    return new Set(moves.map((m) => m.to));
  }, [chess, selected, finished, waitingOpponent]);

  async function handleSquareClick(sq) {
    if (finished || waitingOpponent) return;

    if (selected && legalTargets.has(sq)) {
      const from = selected;
      const to = sq;
      setSelected(null);

      try {
        const usedAttempts = wrongMoves + 1;
        const data = await api('/api/chess/guess', { runId, from, to, promotion: 'q', attempt: usedAttempts, step, puzzleIndex: puzzleIdx });

        if (data.analysis) {
          setLastAnalysis(data.analysis);
          if (data.analysis.evalAfter) {
            setEvalInfo(data.analysis.evalAfter);
          }
          setMoveBadge({
            square: to,
            symbol: data.analysis.symbol,
            color: data.analysis.color,
            label: data.analysis.label,
          });
        }
        if (data.review) {
          setPuzzleReview(data.review);
        }

        if (data.correct) {
          const nextBoard = new Chess(currentFen);
          const taken = nextBoard.move({ from, to, promotion: 'q' }).captured;
          // A captured piece bursts into shards of its own colour.
          if (taken) burstFrom(squareAt(to), { colors: SHARDS[playerColor === 'w' ? 'b' : 'w'], count: 34, speed: 58, size: 3, life: 0.8 });
          else burstFrom(squareAt(to), { count: 12, speed: 26 });
          const afterPlayerFen = nextBoard.fen();
          setCurrentFen(afterPlayerFen);
          setLastMove({ from, to });

          if (data.completed) {
            const score = Math.max(0, 100 - wrongMoves * 20);
            setPuzzleScores((prev) => [...prev, score]);
            setFinished({ won: true, score, solution: data.solution });
            setStatusMsg(activePuzzle.isMate ? 'Checkmate found!' : 'Puzzle solved!');
            fx(wrongMoves === 0 ? 'perfect' : 'correct', {
              title: activePuzzle.isMate ? 'Checkmate!' : 'Solved!',
              sub: wrongMoves === 0 ? 'No mistakes' : `${wrongMoves} wrong ${wrongMoves === 1 ? 'move' : 'moves'}`,
              points: `+${score}`,
            });
          } else {
            setStep(data.nextStep);
            setWaitingOpponent(true);
            setStatusMsg('Good move! Now they reply…');
            fx('step');
            setTimeout(() => {
              const replyBoard = new Chess(afterPlayerFen);
              if (data.opponentMove && data.opponentMove.length >= 4) {
                const reply = replyBoard.move({
                  from: data.opponentMove.slice(0, 2),
                  to: data.opponentMove.slice(2, 4),
                  promotion: data.opponentMove[4] || undefined,
                });
                if (reply.captured) burstFrom(squareAt(reply.to), { colors: SHARDS[playerColor], count: 34, speed: 58, size: 3, life: 0.8 });
                setLastMove(parseUciSquares(data.opponentMove));
              }
              setCurrentFen(replyBoard.fen());
              setWaitingOpponent(false);
              setStatusMsg('Your move!');
            }, 350);
          }
        } else {
          const nextWrong = wrongMoves + 1;
          const nextLeft = attemptsLeft - 1;
          burstFrom(squareAt(to), { colors: ['#ff6259', '#a32c42', '#ffcf3f'], count: 18, speed: 44 });
          setWrongMoves(nextWrong);
          setAttemptsLeft(nextLeft);
          setWrongSquare(to);
          setBoardShake(true);
          setTimeout(() => {
            setBoardShake(false);
            setWrongSquare(null);
          }, 420);
          if (nextLeft <= 0) {
            const solText = Array.isArray(data.solution) ? data.solution.join(' ') : data.solution;
            setPuzzleScores((prev) => [...prev, 0]);
            setFinished({ won: false, score: 0, solution: solText });
            setStatusMsg(`Out of chances! Solution: ${solText}`);
            fx('wrong', { title: 'Defeated!', sub: `The answer was ${solText}`, wreck: 'heart' });
          } else {
            setStatusMsg(`Not that one. ${nextLeft} ${nextLeft === 1 ? 'chance' : 'chances'} left.`);
            fx('wrong', { title: 'Wrong move!', points: '−20' });
          }
        }
      } catch (err) {
        setStatusMsg(err.message);
      }
      return;
    }

    const piece = chess.get(sq);
    if (piece && piece.color === playerColor && chess.turn() === playerColor) {
      setSelected(sq === selected ? null : sq);
      fx('click');
    } else {
      setSelected(null);
    }
  }

  const scoreSum = puzzleScores.reduce((a, b) => a + b, 0);
  const runPoints = Math.round(scoreSum / puzzles.length);
  // The best average still possible if every remaining move is right.
  const unplayed = puzzles.length - puzzleScores.length - (finished ? 0 : 1);
  const bestAverage = Math.round((scoreSum + (finished ? 0 : Math.max(0, 100 - wrongMoves * 20)) + unplayed * 100) / puzzles.length);
  const solution = finished && (Array.isArray(finished.solution) ? finished.solution.join(' ') : finished.solution);

  return (
    <div className="game chess">
      <div className="gamebar">
        <div className="gamebar__meters">
          <Count what="Puzzle" at={puzzleIdx + 1} of={puzzles.length} />
          <Hearts left={attemptsLeft} max={chessData.maxAttempts || 5} />
          <Fuse label="Clock, −2/sec" left={MAX_CHESS_TIME - elapsed} max={MAX_CHESS_TIME} rate={2} burning={!allPuzzlesDone} />
          {!allPuzzlesDone && <Stake value={bestAverage - elapsed * 2} gain={bestAverage} />}
        </div>
        {!allPuzzlesDone && <SkipButton onSkip={() => skip(false)} />}
      </div>

      <div className="chess__cols">
      <div className="chess-board-wrap">
        <div
          className={`chess-eval-bar ${playerColor === 'b' ? 'flipped' : ''}`}
          title={evalInfo ? `Stockfish 19 Lite eval: ${evalInfo.display}` : 'Evaluation bar'}
        >
          <div
            className="chess-eval-fill-white"
            style={{ height: `${Math.max(4, Math.min(96, evalInfo?.winProbWhite ?? 50))}%` }}
          />
          {evalInfo && (() => {
            const whiteAhead = (evalInfo.winProbWhite ?? 50) >= 50;
            const isFlipped = playerColor === 'b';
            const placeTop = whiteAhead ? isFlipped : !isFlipped;
            const onWhite = whiteAhead;
            return (
              <span
                className={`chess-eval-label ${placeTop ? 'top' : 'bottom'} ${onWhite ? 'on-white' : 'on-dark'}`}
              >
                {evalInfo.display}
              </span>
            );
          })()}
        </div>

        <div className={`chess-board ${boardShake ? 'board-shake' : ''} ${finished?.won ? 'board-solved' : ''}`}>
          {ranks.map((rank, rIdx) =>
            files.map((file, fIdx) => {
              const sq = `${file}${rank}`;
              const isLight = (FILES.indexOf(file) + RANKS.indexOf(rank)) % 2 === 0;
              const piece = chess.get(sq);
              const isSelected = selected === sq;
              const isLegal = legalTargets.has(sq);
              const isLastMove = lastMove && (lastMove.from === sq || lastMove.to === sq);
              const isCheckedKing = isInCheck && piece?.type === 'k' && piece?.color === checkedTurn;
              const isOwnPiece = piece && piece.color === playerColor && !finished && !waitingOpponent;
              const showRankCoord = fIdx === 0;
              const showFileCoord = rIdx === 7;
              const badge = moveBadge && moveBadge.square === sq ? moveBadge : null;

              return (
                <div
                  key={sq}
                  data-sq={sq}
                  className={[
                    'chess-square',
                    isLight ? 'light' : 'dark',
                    isLastMove ? 'last-move' : '',
                    isSelected ? 'selected' : '',
                    isLegal ? (piece ? 'legal-capture' : 'legal') : '',
                    isCheckedKing ? 'in-check' : '',
                    wrongSquare === sq ? 'wrong-flash' : '',
                    isOwnPiece ? 'own-piece' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => handleSquareClick(sq)}
                  title={sq}
                >
                  {showRankCoord && <span className="chess-coord rank">{rank}</span>}
                  {showFileCoord && <span className="chess-coord file">{file}</span>}
                  {badge && (
                    <span
                      className="chess-move-badge"
                      style={{ background: badge.color }}
                      title={badge.label}
                    >
                      {badge.symbol}
                    </span>
                  )}
                  {piece && (
                    <ChessPiece
                      type={piece.type}
                      color={piece.color}
                      isMoving={lastMove?.to === sq}
                    />
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

        <div className="chess__side">
          <div className="panel brief">
            <h2>{turn} {activePuzzle.isMate ? 'to move and checkmate' : 'to move'}</h2>
            <p className="brief__source">{activePuzzle.theme}. Rated {activePuzzle.rating} on Lichess.</p>
            {totalMoves > 1 && <p className="brief__move">Move {Math.min(step + 1, totalMoves)} of {totalMoves}</p>}
            {!finished && <p className={`brief__status ${statusMsg ? '' : 'brief__status--idle'}`} role="status">{statusMsg || 'Pick a piece, then pick where it goes.'}</p>}
          </div>

          {lastAnalysis && !finished && (
            <div className="panel verdict" style={{ '--tone': lastAnalysis.color }}>
              <span className="verdict__mark">{lastAnalysis.symbol}</span>
              <div>
                <strong>{lastAnalysis.playedMoveSan}: {lastAnalysis.label}</strong>
                <p>{lastAnalysis.explanation}</p>
              </div>
              <div className="verdict__eval">
                <strong>{lastAnalysis.evalAfter?.display || '0.00'}</strong>
                <span>{lastAnalysis.accuracy}% accurate</span>
              </div>
            </div>
          )}

          {finished && (
            <div ref={resultRef} className={`panel result ${finished.won ? 'result--won' : 'result--lost'}`}>
              <div className="result__row">
                {!finished.won && <Wreck kind="heart" still className="result__wreck" />}
                <div>
                  <h3 className="result__title">
                    {finished.won ? (activePuzzle.isMate ? 'Checkmate!' : 'Puzzle solved') : 'Puzzle lost'}
                  </h3>
                  <p>
                    {finished.won
                      ? wrongMoves === 0
                        ? 'No wrong moves.'
                        : `${wrongMoves} wrong ${wrongMoves === 1 ? 'move' : 'moves'}, −${wrongMoves * 20} points.`
                      : `The answer was ${solution}.`}
                    {puzzleReview ? ` Stockfish accuracy ${puzzleReview.accuracy}%.` : ''}
                  </p>
                </div>
                <div className="result__gain">
                  <strong>+{finished.score}</strong>
                  <span>of 100</span>
                </div>
              </div>

              {puzzleReview && (
                <>
                  <div className="review__chips">
                    {RATING_ORDER.filter((key) => puzzleReview.counts?.[key] > 0).map((key) => {
                      const meta = RATING_STYLE[key];
                      return (
                        <span key={key} style={{ '--tone': meta.color }}>
                          <b>{meta.symbol}</b> {puzzleReview.counts[key]} {meta.label}
                        </span>
                      );
                    })}
                  </div>
                  <div className="review__list">
                    {puzzleReview.moves.map((m, idx) => (
                      <div key={`${m.step}-${m.playedMove}-${idx}`} style={{ '--tone': m.color }}>
                        <b>{m.symbol}</b>
                        <span>
                          {m.playedMoveSan} {m.label}
                          {!m.correct && m.bestMoveSan ? `, best was ${m.bestMoveSan}` : ''}
                        </span>
                        <span>{m.evalAfter?.display || '0.00'}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {puzzleIdx + 1 < puzzles.length ? (
                <NextButton onClick={handleNextPuzzle}>Next puzzle</NextButton>
              ) : (
                <>
                  <p>All puzzles: {scoreSum} of {puzzles.length * 100}. That adds +{runPoints} to your run.</p>
                  <NextButton onClick={() => onComplete(runPoints, scoreSum > 0)}>Continue</NextButton>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
