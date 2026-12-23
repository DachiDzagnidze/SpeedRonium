import { useEffect, useState } from 'react';
import { SkipForward, CheckCircle2, ArrowDown, History } from 'lucide-react';

const MAX_TRIVIA_SCORE = 300;
const MAX_TIMER_SCORE = 200;

export default function WikiTriviaGame({ runId, wikiData, onComplete, onSkip }) {
  const [timeline, setTimeline] = useState([wikiData.anchor]); // sorted by year
  const [queue, setQueue] = useState(wikiData.queue);
  const [attemptsLeft, setAttemptsLeft] = useState(wikiData.maxAttempts || 4);
  const [wrongCount, setWrongCount] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [finished, setFinished] = useState(null); // { won, triviaScore }
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (finished) return;
    const id = setInterval(() => setElapsed((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [finished]);

  const currentCard = queue[0] || null;

  async function handlePlace(positionIndex) {
    if (!currentCard || finished || submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/wikitrivia/place', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          runId,
          cardId: currentCard.id,
          positionIndex,
          timelineIds: timeline.map((c) => c.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Placement failed');

      const updatedTimeline = [...timeline, data.card].sort((a, b) => a.year - b.year);
      const nextQueue = queue.slice(1);
      setTimeline(updatedTimeline);
      setQueue(nextQueue);

      let nextWrong = wrongCount;
      let nextLeft = attemptsLeft;

      if (data.correct) {
        setFeedback({ ok: true, text: `Correct! "${data.card.title}" was in ${data.card.year}.` });
      } else {
        nextWrong += 1;
        nextLeft -= 1;
        setWrongCount(nextWrong);
        setAttemptsLeft(nextLeft);
        setFeedback({
          ok: false,
          text: `Wrong slot! "${data.card.title}" happened in ${data.card.year} (-50 pts).`,
        });
      }

      if (nextLeft <= 0) {
        setFinished({ won: false, triviaScore: 0 });
      } else if (nextQueue.length === 0) {
        const triviaScore = Math.max(0, MAX_TRIVIA_SCORE - nextWrong * 50);
        setFinished({ won: true, triviaScore });
      }
    } catch (err) {
      setFeedback({ ok: false, text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  const triviaScore = finished ? finished.triviaScore : Math.max(0, MAX_TRIVIA_SCORE - wrongCount * 50);
  const timerScore = Math.max(0, MAX_TIMER_SCORE - elapsed * 2);
  const rawTotal = triviaScore + timerScore;
  const normalizedGauntletScore = Math.round((rawTotal / 500) * 100);

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <span style={{ color: 'var(--accent)', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            WikiTrivia • {queue.length} Cards Left
          </span>
          <h2 style={{ margin: '4px 0 0', fontSize: '1.4rem' }}>Place Events on the Timeline</h2>
        </div>
        {!finished && (
          <button className="btn btn-skip" onClick={onSkip} type="button">
            <SkipForward size={16} /> Skip (F)
          </button>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, fontSize: '0.86rem', color: 'var(--text-muted)', flexWrap: 'wrap', gap: 10 }}>
        <span>Lives: <strong style={{ color: attemptsLeft <= 1 ? '#f87171' : '#4ade80' }}>{attemptsLeft} / 4</strong></span>
        <div style={{ display: 'flex', gap: 14 }}>
          <span>Trivia (-50/err): <strong style={{ color: 'var(--text)' }}>{triviaScore} / 300</strong></span>
          <span>Timer (-2/s): <strong style={{ color: timerScore < 80 ? '#fb923c' : '#4ade80' }}>{timerScore} / 200</strong></span>
        </div>
      </div>

      {currentCard && !finished && (
        <div style={{ background: 'linear-gradient(135deg, rgba(56,189,248,0.14), rgba(99,102,241,0.14))', border: '1px solid var(--accent)', borderRadius: 14, padding: 16, marginBottom: 18 }}>
          <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: 'var(--accent)', fontWeight: 700 }}>
            Next Card to Place • {currentCard.category}
          </div>
          <div style={{ fontSize: '1.2rem', fontWeight: 700, marginTop: 4 }}>{currentCard.title}</div>
          <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: 4 }}>{currentCard.summary}</div>
        </div>
      )}

      {feedback && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            marginBottom: 14,
            fontSize: '0.92rem',
            fontWeight: 600,
            background: feedback.ok ? 'rgba(34, 197, 94, 0.14)' : 'rgba(239, 68, 68, 0.14)',
            border: `1px solid ${feedback.ok ? 'rgba(34,197,94,0.4)' : 'rgba(239,68,68,0.4)'}`,
            color: feedback.ok ? '#4ade80' : '#fca5a5',
          }}
        >
          {feedback.text}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {!finished && currentCard && (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={submitting}
            onClick={() => handlePlace(0)}
            style={{ borderStyle: 'dashed', padding: '8px 12px', fontSize: '0.84rem' }}
          >
            <ArrowDown size={14} /> Place Before {timeline[0]?.year}
          </button>
        )}

        {timeline.map((item, idx) => (
          <div key={item.id}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, padding: '12px 16px', gap: 12 }}>
              <div>
                <div style={{ fontWeight: 700 }}>{item.title}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{item.category} — {item.summary}</div>
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '1.15rem', color: '#fbbf24', flexShrink: 0 }}>
                {item.year}
              </div>
            </div>

            {!finished && currentCard && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={submitting}
                onClick={() => handlePlace(idx + 1)}
                style={{ width: '100%', marginTop: 8, borderStyle: 'dashed', padding: '8px 12px', fontSize: '0.84rem' }}
              >
                <ArrowDown size={14} />{' '}
                {idx === timeline.length - 1
                  ? `Place After ${item.year}`
                  : `Place Between ${item.year} & ${timeline[idx + 1].year}`}
              </button>
            )}
          </div>
        ))}
      </div>

      {finished && (
        <div style={{ background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: 14, padding: 18, marginTop: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: finished.won ? '#4ade80' : '#f87171', display: 'flex', alignItems: 'center', gap: 8 }}>
                <History size={18} /> {finished.won ? 'Timeline Completed!' : 'Out of Lives!'}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>
                WikiTrivia Total: <strong>{triviaScore}</strong> (Trivia) + <strong>{timerScore}</strong> (Timer) ={' '}
                <strong style={{ color: '#4ade80' }}>{rawTotal} / 500</strong>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Gauntlet</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#4ade80' }}>
                +{normalizedGauntletScore} / 100
              </div>
            </div>
          </div>
          <button className="btn btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={() => onComplete(normalizedGauntletScore)}>
            <CheckCircle2 size={18} /> Continue to Next Trivia
          </button>
        </div>
      )}
    </div>
  );
}
