import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { SkipForward, CheckCircle2, Crown } from 'lucide-react';
import ChessPiece from './ChessPiece';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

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
  const [waitingOpponent, setWaitingOpponent] = useState(false);
  const [boardShake, setBoardShake] = useState(false);
  const [wrongSquare, setWrongSquare] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [finished, setFinished] = useState(null); // { won, score, solution }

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
        const res = await fetch('/api/chess/guess', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ runId, from, to, promotion: 'q', attempt: usedAttempts, step, puzzleIndex: puzzleIdx }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to check move (start a new run if server restarted)');
        }

        if (data.correct) {
          const nextBoard = new Chess(currentFen);
          nextBoard.move({ from, to, promotion: 'q' });
          const afterPlayerFen = nextBoard.fen();
          setCurrentFen(afterPlayerFen);
          setLastMove({ from, to });

          if (data.completed) {
            const score = Math.max(0, 100 - wrongMoves * 20);
            setPuzzleScores((prev) => [...prev, score]);
            setFinished({ won: true, score, solution: data.solution });
            setStatusMsg(activePuzzle.isMate ? 'Checkmate found!' : 'Puzzle solved!');
          } else {
            setStep(data.nextStep);
            setWaitingOpponent(true);
            setStatusMsg('Good move! Opponent responding...');
            setTimeout(() => {
              const replyBoard = new Chess(afterPlayerFen);
              if (data.opponentMove && data.opponentMove.length >= 4) {
                replyBoard.move({
                  from: data.opponentMove.slice(0, 2),
                  to: data.opponentMove.slice(2, 4),
                  promotion: data.opponentMove[4] || undefined,
                });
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
          } else {
            setStatusMsg(`Incorrect move! -20 pts penalty (${nextLeft} chances left)`);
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
              </div>
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: finished.won ? '#4ade80' : '#f87171' }}>
              +{finished.score} / 100
            </div>
          </div>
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
