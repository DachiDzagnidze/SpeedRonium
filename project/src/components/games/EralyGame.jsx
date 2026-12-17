import { useEffect, useState, useCallback } from 'react';
import { Calendar, CheckCircle2, Clock, SkipForward } from 'lucide-react';

const QUESTION_TIME = 30;
const MAX_TIMER_SCORE = 200;

export default function EralyGame({ runId, eventData, onComplete, onSkip }) {
  const events = eventData?.events || [];
  const [qIdx, setQIdx] = useState(0);
  const [year, setYear] = useState(1750);
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME);
  const [totalElapsed, setTotalElapsed] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [questionResult, setQuestionResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');

  const currentEvent = events[qIdx];
  const isAllDone = history.length === events.length && events.length > 0;

  const submitAnswer = useCallback(
    async (timedOut = false) => {
      if (!currentEvent || questionResult || submitting || isAllDone) return;
      setSubmitting(true);
      setError('');
      try {
        const res = await fetch('/api/eraly/guess', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            runId,
            eventId: currentEvent.id,
            year: timedOut ? null : Number(year),
            timedOut,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to submit');
        setQuestionResult(data);
        setHistory((prev) => [...prev, { ...data, title: currentEvent.title }]);
      } catch (err) {
        setError(err.message);
      } finally {
        setSubmitting(false);
      }
    },
    [currentEvent, isAllDone, questionResult, runId, submitting, year]
  );

  // Total 90s timer ticks continuously until all 3 questions are finished
  useEffect(() => {
    if (isAllDone || !currentEvent) return;
    const id = setInterval(() => {
      setTotalElapsed((t) => Math.min(90, t + 1));
    }, 1000);
    return () => clearInterval(id);
  }, [currentEvent, isAllDone]);

  // Per-question 30s countdown (stops once this question is answered)
  useEffect(() => {
    if (questionResult || isAllDone || !currentEvent) return;
    const id = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          submitAnswer(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [currentEvent, isAllDone, questionResult, submitAnswer]);

  function handleNextQuestion() {
    if (qIdx + 1 < events.length) {
      setQIdx((i) => i + 1);
      setQuestionResult(null);
      setTimeLeft(QUESTION_TIME);
      setYear(1750);
    }
  }

  const questionsScore = history.reduce((sum, h) => sum + h.score, 0);
  const timerScore = Math.max(0, MAX_TIMER_SCORE - totalElapsed * 2);
  const rawTotal = questionsScore + timerScore; // max 500 (300 + 200)
  const normalizedGauntletScore = Math.round((rawTotal / 500) * 100);

  if (!currentEvent) {
    return <div className="panel">Loading Eraly events...</div>;
  }

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <span style={{ color: 'var(--accent)', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Eraly • Question {Math.min(qIdx + 1, events.length)} / {events.length}
          </span>
          <h2 style={{ margin: '4px 0 0', fontSize: '1.45rem' }}>{currentEvent.title}</h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            className={`tension-timer ${
              timeLeft <= 7 ? 'tension-critical' : timeLeft <= 15 ? 'tension-urgent' : 'tension-calm'
            }`}
            style={{ padding: '6px 12px', fontSize: '0.95rem' }}
          >
            <Clock size={16} />
            <span>{timeLeft}s / 30s</span>
          </div>
          {!isAllDone && (
            <button className="btn btn-skip" onClick={onSkip} type="button">
              <SkipForward size={16} /> Skip (F)
            </button>
          )}
        </div>
      </div>

      {/* Compact Eraly Score Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, fontSize: '0.86rem', color: 'var(--text-muted)', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 14 }}>
          <span>Questions: <strong style={{ color: 'var(--text)' }}>{questionsScore} / 300</strong></span>
          <span>Timer (-2/s): <strong style={{ color: timerScore < 80 ? '#fb923c' : '#4ade80' }}>{timerScore} / 200</strong></span>
        </div>
        <span>Total Time: <strong>{totalElapsed}s / 90s</strong></span>
      </div>

      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 18, marginBottom: 18 }}>
        <p style={{ margin: '0 0 10px', fontSize: '1.04rem', lineHeight: 1.55 }}>{currentEvent.description}</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          <span>Era: <strong style={{ color: 'var(--text)' }}>{currentEvent.era}</strong></span>
          <span>•</span>
          <span>Hint: <strong style={{ color: 'var(--accent)' }}>{currentEvent.hint}</strong></span>
        </div>
      </div>

      {!questionResult ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitAnswer(false);
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 14, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                Select Year (1 – 2026)
              </label>
              <input
                type="range"
                min={1}
                max={2026}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--accent)' }}
              />
            </div>
            <div style={{ width: 130 }}>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                Exact Year
              </label>
              <input
                type="number"
                className="input"
                min={1}
                max={2026}
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
            </div>
          </div>

          {error && <p style={{ color: 'var(--red)', fontSize: '0.9rem' }}>{error}</p>}

          <button className="btn btn-primary" type="submit" disabled={submitting} style={{ width: '100%', padding: '13px 20px' }}>
            <Calendar size={18} /> {submitting ? 'Checking...' : `Lock In Year ${year}`}
          </button>
        </form>
      ) : (
        <div style={{ background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: 14, padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 8, background: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24', fontWeight: 800, fontSize: '0.85rem', marginBottom: 6 }}>
                {questionResult.tier}
              </div>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                {questionResult.guessedYear !== null
                  ? `Your Guess: ${questionResult.guessedYear} • Actual Year: ${questionResult.actualYear}`
                  : `Time Expired! Actual Year: ${questionResult.actualYear}`}
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: 4 }}>
                {questionResult.diff === null
                  ? '0 points (30s limit reached)'
                  : questionResult.diff === 0
                  ? 'Exact Date! Time traveler!'
                  : `${questionResult.diff} years ${questionResult.guessedYear < questionResult.actualYear ? 'too early' : 'too late'}`}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Question Score</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#4ade80' }}>
                +{questionResult.score} / 100
              </div>
            </div>
          </div>

          {qIdx + 1 < events.length ? (
            <button className="btn btn-primary" style={{ width: '100%', marginTop: 16 }} onClick={handleNextQuestion}>
              Next Question ({qIdx + 2} / {events.length})
            </button>
          ) : (
            <div style={{ marginTop: 16, borderTop: '1px solid var(--border)', paddingTop: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                <div style={{ fontSize: '0.92rem' }}>
                  Eraly Total: <strong>{questionsScore}</strong> (Questions) + <strong>{timerScore}</strong> (Timer) ={' '}
                  <strong style={{ color: '#4ade80' }}>{rawTotal} / 500</strong>
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--accent)' }}>
                  Gauntlet: +{normalizedGauntletScore} / 100
                </div>
              </div>
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => onComplete(normalizedGauntletScore)}>
                <CheckCircle2 size={18} /> Finish Eraly &amp; Continue
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
