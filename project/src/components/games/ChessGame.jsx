import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { SkipForward, CheckCircle2, Crown } from 'lucide-react';
import ChessPiece from './ChessPiece';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const RATING_ORDER = [
  'brilliant',
  'great',
  'tricky',
  'best',
  'excellent',
  'good',
  'miss',
  'inaccuracy',
  'mistake',
  'blunder',
];

const RATING_STYLE = {
  brilliant: { label: 'Brilliant', symbol: '!!', color: '#22d3ee', bg: 'rgba(34, 211, 238, 0.16)' },
  great: { label: 'Great', symbol: '!', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.16)' },
  tricky: { label: 'Tricky', symbol: '!?', color: '#a855f7', bg: 'rgba(168, 85, 247, 0.16)' },
  best: { label: 'Best Move', symbol: '★', color: '#81b64c', bg: 'rgba(129, 182, 76, 0.16)' },
  excellent: { label: 'Excellent', symbol: '✓', color: '#96bc4b', bg: 'rgba(150, 188, 75, 0.16)' },
  good: { label: 'Good', symbol: '○', color: '#95b776', bg: 'rgba(149, 183, 118, 0.14)' },
  miss: { label: 'Miss', symbol: '×', color: '#ff7769', bg: 'rgba(255, 119, 105, 0.16)' },
  inaccuracy: { label: 'Inaccuracy', symbol: '?!', color: '#f7c045', bg: 'rgba(247, 192, 69, 0.16)' },
  mistake: { label: 'Mistake', symbol: '?', color: '#e58f2a', bg: 'rgba(229, 143, 42, 0.16)' },
  blunder: { label: 'Blunder', symbol: '??', color: '#ca3431', bg: 'rgba(202, 52, 49, 0.18)' },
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

export default function ChessGame({ runId, chessData, onComplete, onSkip }) {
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
  const [submitting, setSubmitting] = useState(false);
  const [waitingOpponent, setWaitingOpponent] = useState(false);
  const [boardShake, setBoardShake] = useState(false);
  const [wrongSquare, setWrongSquare] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [lastAnalysis, setLastAnalysis] = useState(null);
  const [moveBadge, setMoveBadge] = useState(null); // { square, symbol, color, label }
  const [evalInfo, setEvalInfo] = useState(null); // { display, winProbWhite }
  const [puzzleReview, setPuzzleReview] = useState(null); // { accuracy, counts, moves }
  const [finished, setFinished] = useState(null); // { won, score, solution }

  const timersRef = useRef([]);
  const wrongRewindRef = useRef(null); // { timerId, prevFen, prevLastMove, prevEvalInfo }

  function clearAllTimers() {
    for (const id of timersRef.current) clearTimeout(id);
    timersRef.current = [];
    if (wrongRewindRef.current?.timerId) {
      clearTimeout(wrongRewindRef.current.timerId);
    }
    wrongRewindRef.current = null;
  }

  function scheduleTimeout(fn, ms) {
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }

  function applyPendingRewind() {
    const pending = wrongRewindRef.current;
    if (!pending) return null;
    if (pending.timerId) {
      clearTimeout(pending.timerId);
      timersRef.current = timersRef.current.filter((t) => t !== pending.timerId);
    }
    wrongRewindRef.current = null;
    setCurrentFen(pending.prevFen);
    setLastMove(pending.prevLastMove);
    setEvalInfo(pending.prevEvalInfo);
    setMoveBadge(null);
    setWrongSquare(null);
    setBoardShake(false);
    return pending.prevFen;
  }

  useEffect(() => {
    return () => clearAllTimers();
  }, []);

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
    clearAllTimers();
    const nextPuz = puzzles[nextIdx];
    const nextFen = buildInitialFen(nextPuz.fen, nextPuz.setupMove);
    setPuzzleIdx(nextIdx);
    setCurrentFen(nextFen);
    setLastMove(parseUciSquares(nextPuz.setupMove));
    setSelected(null);
    setAttemptsLeft(chessData.maxAttempts || 5);
    setWrongMoves(0);
    setStep(0);
    setSubmitting(false);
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
    if (!selected || finished || waitingOpponent || submitting) return new Set();
    const moves = chess.moves({ square: selected, verbose: true });
    return new Set(moves.map((m) => m.to));
  }, [chess, selected, finished, waitingOpponent, submitting]);

  async function handleSquareClick(sq) {
    if (finished || waitingOpponent || submitting) return;

    // If a wrong move is temporarily displayed, clicking any square snaps back
    // immediately so speedrunners don't have to wait for the rewind timer.
    let activeFen = currentFen;
    let activeBoard = chess;
    if (wrongRewindRef.current) {
      const rewoundFen = applyPendingRewind();
      if (rewoundFen) {
        activeFen = rewoundFen;
        activeBoard = new Chess(rewoundFen);
      }
      const clickedPiece = activeBoard.get(sq);
      if (clickedPiece && clickedPiece.color === playerColor && activeBoard.turn() === playerColor) {
        setSelected(sq);
      } else {
        setSelected(null);
      }
      return;
    }

    if (selected && legalTargets.has(sq)) {
      const from = selected;
      const to = sq;
      const prevFen = activeFen;
      const prevLastMove = lastMove;
      const prevEvalInfo = evalInfo;
      const movingPiece = activeBoard.get(from);
      const isPromotion =
        movingPiece?.type === 'p' && (to[1] === '8' || to[1] === '1');
      const moveOpts = isPromotion ? { from, to, promotion: 'q' } : { from, to };

      // Move the piece optimistically so it immediately follows the clicked square
      const nextBoard = new Chess(prevFen);
      let appliedMove = null;
      try {
        appliedMove = nextBoard.move(moveOpts);
      } catch {
        appliedMove = null;
      }
      if (!appliedMove) {
        setSelected(null);
        return;
      }

      const afterPlayerFen = nextBoard.fen();
      setSelected(null);
      setSubmitting(true);
      setMoveBadge(null);
      setWrongSquare(null);
      setBoardShake(false);
      setCurrentFen(afterPlayerFen);
      setLastMove({ from, to });

      try {
        const usedAttempts = wrongMoves + 1;
        const res = await fetch('/api/chess/guess', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            runId,
            from,
            to,
            promotion: isPromotion ? 'q' : undefined,
            attempt: usedAttempts,
            step,
            puzzleIndex: puzzleIdx,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to check move (start a new run if server restarted)');
        }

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
          setSubmitting(false);
          if (data.completed) {
            const score = Math.max(0, 100 - wrongMoves * 20);
            setPuzzleScores((prev) => [...prev, score]);
            setFinished({ won: true, score, solution: data.solution });
            setStatusMsg(activePuzzle.isMate ? 'Checkmate found!' : 'Puzzle solved!');
          } else {
            setStep(data.nextStep);
            setWaitingOpponent(true);
            setStatusMsg('Good move! Opponent responding...');
            scheduleTimeout(() => {
              const replyBoard = new Chess(afterPlayerFen);
              if (data.opponentMove && data.opponentMove.length >= 4) {
                replyBoard.move({
                  from: data.opponentMove.slice(0, 2),
                  to: data.opponentMove.slice(2, 4),
                  promotion: data.opponentMove[4] || undefined,
                });
                setLastMove(parseUciSquares(data.opponentMove));
                // Clear player's badge so it doesn't linger on an old/captured square
                setMoveBadge(null);
              }
              setCurrentFen(replyBoard.fen());
              setWaitingOpponent(false);
              setStatusMsg('Your move!');
            }, 350);
          }
        } else {
          const nextWrong = wrongMoves + 1;
          const nextLeft = attemptsLeft - 1;
          setWrongMoves(nextWrong);
          setAttemptsLeft(nextLeft);
          setWrongSquare(to);
          setBoardShake(true);
          setSubmitting(false);

          scheduleTimeout(() => {
            setBoardShake(false);
            setWrongSquare(null);
          }, 420);

          if (nextLeft <= 0) {
            const solText = Array.isArray(data.solution) ? data.solution.join(' ') : data.solution;
            setPuzzleScores((prev) => [...prev, 0]);
            setFinished({ won: false, score: 0, solution: solText });
            setStatusMsg(`Out of chances! Solution: ${solText}`);
          } else {
            setStatusMsg(`Incorrect move! -20 pts penalty (${nextLeft} chances left) — click to retry`);
            const timerId = scheduleTimeout(() => {
              if (wrongRewindRef.current?.timerId !== timerId) return;
              wrongRewindRef.current = null;
              setCurrentFen(prevFen);
              setLastMove(prevLastMove);
              setEvalInfo(prevEvalInfo);
              setMoveBadge(null);
            }, 950);
            wrongRewindRef.current = {
              timerId,
              prevFen,
              prevLastMove,
              prevEvalInfo,
            };
          }
        }
      } catch (err) {
        // Roll back the optimistic move if the request failed
        setCurrentFen(prevFen);
        setLastMove(prevLastMove);
        setEvalInfo(prevEvalInfo);
        setMoveBadge(null);
        setSubmitting(false);
        setStatusMsg(err.message);
      }
      return;
    }

    const piece = activeBoard.get(sq);
    if (piece && piece.color === playerColor && activeBoard.turn() === playerColor) {
      setSelected(sq === selected ? null : sq);
    } else {
      setSelected(null);
    }
  }

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <span style={{ color: 'var(--accent)', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Puzzle {puzzleIdx + 1} / {puzzles.length} • Lichess {activePuzzle.rating} • {activePuzzle.theme}
          </span>
          <h2 style={{ margin: '4px 0 0', fontSize: '1.45rem' }}>
            {activePuzzle.title} —{' '}
            <span style={{ color: '#fbbf24' }}>
              {turn} {activePuzzle.isMate ? 'to Move & Checkmate' : 'to Move — Best Move'}
            </span>
          </h2>
        </div>
        {!(finished && puzzleIdx + 1 >= puzzles.length) && (
          <button className="btn btn-skip" onClick={onSkip} type="button">
            <SkipForward size={16} /> Skip (F)
          </button>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
        <span>Chances remaining: <strong style={{ color: attemptsLeft <= 2 ? '#f87171' : '#4ade80' }}>{attemptsLeft} / 5</strong></span>
        {totalMoves > 1 && (
          <span>Move: <strong style={{ color: 'var(--accent)' }}>{Math.min(step + 1, totalMoves)} / {totalMoves}</strong></span>
        )}
        <span>Wrong move penalty: <strong>-20 pts</strong></span>
      </div>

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
              const isOwnPiece = piece && piece.color === playerColor && !finished && !waitingOpponent && !submitting;
              const showRankCoord = fIdx === 0;
              const showFileCoord = rIdx === 7;
              const badge = moveBadge && moveBadge.square === sq ? moveBadge : null;

              return (
                <div
                  key={sq}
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

      {lastAnalysis && (
        <div
          className="chess-rating-banner"
          style={{
            background: lastAnalysis.bg || 'var(--bg-card)',
            borderColor: lastAnalysis.color || 'var(--border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                background: lastAnalysis.color,
                color: '#0b1120',
                fontFamily: 'var(--font-mono)',
                fontWeight: 900,
                fontSize: '0.82rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {lastAnalysis.symbol}
            </span>
            <div>
              <div style={{ fontWeight: 800, color: lastAnalysis.color, fontSize: '0.94rem' }}>
                {lastAnalysis.playedMoveSan} is {lastAnalysis.label}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {lastAnalysis.explanation}
              </div>
            </div>
          </div>
          <div style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
            <div style={{ fontWeight: 800, color: 'var(--text)' }}>
              {lastAnalysis.evalAfter?.display || '0.00'}
            </div>
            <div style={{ color: 'var(--text-muted)' }}>
              {lastAnalysis.accuracy}% acc
            </div>
          </div>
        </div>
      )}

      {statusMsg && !finished && (
        <p style={{ textAlign: 'center', color: '#fb923c', fontWeight: 600, marginTop: 12 }}>{statusMsg}</p>
      )}

      {finished && (
        <div style={{ background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: 14, padding: 18, marginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: finished.won ? '#4ade80' : '#f87171', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Crown size={18} />{' '}
                {finished.won
                  ? activePuzzle.isMate
                    ? 'Checkmate Delivered!'
                    : 'Puzzle Solved!'
                  : `Failed! Solution was ${Array.isArray(finished.solution) ? finished.solution.join(' ') : finished.solution}`}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>
                Wrong attempts: {wrongMoves} (-{wrongMoves * 20} pts)
                {puzzleReview ? ` • Stockfish 19 Lite Accuracy: ${puzzleReview.accuracy}%` : ''}
              </div>
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: finished.won ? '#4ade80' : '#f87171' }}>
              +{finished.score} / 100
            </div>
          </div>

          {puzzleReview && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid rgba(148,163,184,0.16)' }}>
              <div className="chess-review-grid">
                {RATING_ORDER.filter((key) => puzzleReview.counts?.[key] > 0).map((key) => {
                  const meta = RATING_STYLE[key];
                  return (
                    <span
                      key={key}
                      className="chess-rating-chip"
                      style={{
                        background: meta.bg,
                        color: meta.color,
                        border: `1px solid ${meta.color}`,
                      }}
                    >
                      <span>{meta.symbol}</span>
                      <span>{puzzleReview.counts[key]}× {meta.label}</span>
                    </span>
                  );
                })}
              </div>

              <div className="chess-review-list">
                {puzzleReview.moves.map((m, i) => (
                  <div className="chess-review-row" key={`${m.step}-${m.playedMove}-${i}`}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        style={{
                          minWidth: 22,
                          height: 20,
                          borderRadius: 999,
                          background: m.color,
                          color: '#0b1120',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 900,
                          fontSize: '0.7rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '0 4px',
                        }}
                      >
                        {m.symbol}
                      </span>
                      <strong>{m.playedMoveSan}</strong>
                      <span style={{ color: m.color, fontWeight: 700 }}>{m.label}</span>
                      {!m.correct && m.bestMoveSan && (
                        <span style={{ color: 'var(--text-muted)' }}>
                          (best: {m.bestMoveSan})
                        </span>
                      )}
                    </div>
                    <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                      {m.evalAfter?.display || '0.00'} • {m.accuracy}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {puzzleIdx + 1 < puzzles.length ? (
            <button className="btn btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={handleNextPuzzle}>
              Next Puzzle ({puzzleIdx + 2} / {puzzles.length})
            </button>
          ) : (
            <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, fontSize: '0.92rem' }}>
                <span>
                  {puzzles.length} Puzzles Total:{' '}
                  <strong style={{ color: '#4ade80' }}>
                    {puzzleScores.reduce((a, b) => a + b, 0)} / {puzzles.length * 100}
                  </strong>
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--accent)' }}>
                  Gauntlet: +{Math.round(puzzleScores.reduce((a, b) => a + b, 0) / puzzles.length)} / 100
                </span>
              </div>
              <button
                className="btn btn-primary"
                style={{ width: '100%' }}
                onClick={() => onComplete(Math.round(puzzleScores.reduce((a, b) => a + b, 0) / puzzles.length))}
              >
                <CheckCircle2 size={18} /> Finish Chess &amp; Continue
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
