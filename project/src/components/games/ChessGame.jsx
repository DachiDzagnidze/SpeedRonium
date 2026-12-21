import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { SkipForward, CheckCircle2, Crown } from 'lucide-react';

const PIECE_UNICODE = {
  wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔',
  bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚',
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export default function ChessGame({ runId, chessData, onComplete, onSkip }) {
  const [selected, setSelected] = useState(null);
  const [attemptsLeft, setAttemptsLeft] = useState(chessData.maxAttempts || 5);
  const [wrongMoves, setWrongMoves] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [finished, setFinished] = useState(null); // { won, score, solution, timeSec, timePenalty }

  const chess = useMemo(() => new Chess(chessData.fen), [chessData.fen]);
  const turn = chess.turn() === 'w' ? 'White' : 'Black';

  const legalTargets = useMemo(() => {
    if (!selected || finished) return new Set();
    const moves = chess.moves({ square: selected, verbose: true });
    return new Set(moves.map((m) => m.to));
  }, [chess, selected, finished]);

  async function handleSquareClick(sq) {
    if (finished || submitting) return;

    if (selected && legalTargets.has(sq)) {
      const from = selected;
      const to = sq;
      setSelected(null);
      setSubmitting(true);

      try {
        // The server counts the attempts and calculates the score, so we only send the move.
        const res = await fetch('/api/chess/guess', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ runId, from, to, promotion: 'q' }),
        });
        const data = await res.json();

        if (!res.ok) {
          setStatusMsg(data.error || 'Move failed');
          return;
        }

        if (!data.correct) {
          setWrongMoves((w) => w + 1);
          setAttemptsLeft((n) => n - 1);
        }

        if (data.finished) {
          setFinished({
            won: data.correct,
            score: data.score,
            solution: data.solution,
            timeSec: data.timeSec,
            timePenalty: data.timePenalty,
          });
          setStatusMsg(data.correct ? 'Checkmate found!' : `Out of chances! Solution: ${data.solution}`);
        } else {
          setStatusMsg(`Not checkmate! -20 pts penalty (${attemptsLeft - 1} chances left)`);
        }
      } catch (err) {
        setStatusMsg(err.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const piece = chess.get(sq);
    if (piece && piece.color === chess.turn()) {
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
            Chess Puzzle • Lichess {chessData.rating} • {chessData.theme}
          </span>
          <h2 style={{ margin: '4px 0 0', fontSize: '1.45rem' }}>
            {chessData.title} — <span style={{ color: '#fbbf24' }}>{turn} to Move &amp; Checkmate</span>
          </h2>
        </div>
        {!finished && (
          <button className="btn btn-skip" onClick={onSkip} type="button">
            <SkipForward size={16} /> Skip (F)
          </button>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
        <span>Chances remaining: <strong style={{ color: attemptsLeft <= 2 ? '#f87171' : '#4ade80' }}>{attemptsLeft} / 5</strong></span>
        <span>Wrong move penalty: <strong>-20 pts</strong></span>
      </div>

      <div className="chess-board">
        {RANKS.map((rank, rIdx) =>
          FILES.map((file, fIdx) => {
            const sq = `${file}${rank}`;
            const isLight = (rIdx + fIdx) % 2 === 0;
            const piece = chess.get(sq);
            const pieceKey = piece ? `${piece.color}${piece.type}` : null;
            const isSelected = selected === sq;
            const isLegal = legalTargets.has(sq);

            return (
              <div
                key={sq}
                className={`chess-square ${isLight ? 'light' : 'dark'} ${isSelected ? 'selected' : ''} ${isLegal ? 'legal' : ''}`}
                onClick={() => handleSquareClick(sq)}
                title={sq}
              >
                {pieceKey && (
                  <span
                    style={{
                      color: piece.color === 'w' ? '#ffffff' : '#0f172a',
                      textShadow: piece.color === 'w' ? '0 1px 3px rgba(0,0,0,0.8)' : '0 1px 2px rgba(255,255,255,0.45)',
                    }}
                  >
                    {PIECE_UNICODE[pieceKey]}
                  </span>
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
                <Crown size={18} /> {finished.won ? 'Checkmate Delivered!' : `Failed! Solution was ${finished.solution}`}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>
                Wrong attempts: {wrongMoves} (-{wrongMoves * 20} pts)
              </div>
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#4ade80' }}>
              +{finished.score} / 100
            </div>
          </div>
          <button className="btn btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={() => onComplete(finished)}>
            <CheckCircle2 size={18} /> Continue to Next Trivia
          </button>
        </div>
      )}
    </div>
  );
}