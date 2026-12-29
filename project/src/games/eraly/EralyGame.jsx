import { useEffect, useEffectEvent, useRef, useState, useCallback } from 'react';
import Postcard from '../../components/ui/Postcard';
import Timeline from './Timeline';
import { Count, Meter, NextButton, SkipButton } from '../../components/ui/ui';
import { Fuse, Stake } from '../../components/ui/Tension';
import { useDanger } from '../../hooks/useDanger';
import { eraForYear } from '../../scene/worlds';
import { LAST_YEAR, clampYear, eraIndex } from './years';
import { fx, reducedMotion, setStage } from '../../effects/fx';
import { api } from '../../utils/api';
import { everySecond } from '../../utils/clock';
import { isTouch } from '../../utils/phone';

const QUESTION_TIME = 30;
const MAX_TIMER_SCORE = 200;
const START_YEAR = 1750;
const TYPING_PAUSE = 260; // ms without a key before the landscape follows a typed year

function announce(r) {
  const sub = r.diff === null ? `It was ${r.actualYear}` : r.diff === 0 ? r.tier : `${years(r.diff)} ${r.guessedYear < r.actualYear ? 'too early' : 'too late'}`;
  const points = `+${r.score}`;
  if (r.diff === null) fx('wrong', { title: 'Too slow!', sub, points, wreck: 'clock' });
  else if (r.diff === 0) fx('perfect', { title: 'Exact year!', sub, points });
  else if (r.score >= 85) fx('perfect', { title: 'So close!', sub, points });
  else if (r.score >= 50) fx('correct', { title: 'Good guess!', sub, points });
  else if (r.score >= 25) fx('near', { title: 'Not far off', sub, points, heat: 0.4 });
  else fx('wrong', { title: 'Way off!', sub, points });
}

const years = (n) => `${n} ${n === 1 ? 'year' : 'years'}`;

// The whole trip at a glance once the last question is answered.
function Trip({ history }) {
  return (
    <ol className="trip" aria-label="Your answers">
      {history.map((h, i) => (
        <li key={h.id} className="trip__stop" style={{ '--i': i }}>
          <Postcard world={eraForYear(h.actualYear).id} />
          <span className="trip__no">{i + 1}</span>
          <strong>{h.actualYear}</strong>
          <h3>{h.title}</h3>
          <p>{h.guessedYear === null ? 'No answer in time' : h.diff === 0 ? 'Exact year!' : `You said ${h.guessedYear}`}</p>
          <em>+{h.score}</em>
        </li>
      ))}
    </ol>
  );
}

// Moves the year by a fixed amount. Holding it down keeps going. A phone only shows −1 and +1, so there it gets faster and faster.
function StepButton({ by, onStep }) {
  const timer = useRef(null);
  const step = useRef(onStep);
  useEffect(() => { step.current = onStep; });
  const stop = () => clearInterval(timer.current);
  useEffect(() => stop, []);
  const start = (e) => {
    if (e.button > 0) return;
    stop();
    let ticks = 0;
    timer.current = setInterval(() => {
      ticks += 1;
      const pace = !isTouch() || Math.abs(by) > 1 || ticks < 18 ? 1 : ticks < 40 ? 6 : 25;
      if (ticks > 4) step.current(by * pace);
    }, 80);
  };
  return (
    <button
      type="button"
      className={`step ${Math.abs(by) > 1 ? 'step--far' : ''}`}
      aria-label={`${by > 0 ? 'Later' : 'Earlier'} by ${Math.abs(by)} ${Math.abs(by) === 1 ? 'year' : 'years'}`}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => onStep(by)}
    >
      {by > 0 ? '+' : '−'}<span className="step__n">{Math.abs(by)}</span>
    </button>
  );
}

// The seconds left for this question. It stands beside the year, and on a phone in the row above the question.
function Countdown({ left }) {
  return (
    <div className={`countdown countdown--${left <= 7 ? 'critical' : left <= 15 ? 'urgent' : 'calm'}`} role="timer" aria-label={`${left} seconds left`}>
      <svg viewBox="0 0 36 36" shapeRendering="crispEdges" aria-hidden="true">
        <rect x="2" y="2" width="32" height="32" pathLength="30" strokeDasharray={`${left} 30`} />
      </svg>
      <strong>{left}</strong>
    </div>
  );
}

// The answer spins up from the guess like a slot machine.
function RollingYear({ from, to }) {
  const [shown, setShown] = useState(() => (reducedMotion() ? to : from));
  useEffect(() => {
    if (reducedMotion()) return undefined;
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      const k = 1 - (1 - n / 18) ** 3;
      setShown(Math.round(from + (to - from) * k));
      if (n >= 18) clearInterval(id);
    }, 45);
    return () => clearInterval(id);
  }, [from, to]);
  return <strong className={shown === to ? 'is-set' : ''}>{shown}</strong>;
}

export default function EralyGame({ runId, eventData, onComplete, onSkip, onSettled }) {
  const events = eventData?.events || [];
  const [qIdx, setQIdx] = useState(0);
  const [year, setYear] = useState(START_YEAR);
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME);
  const [totalElapsed, setTotalElapsed] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [questionResult, setQuestionResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const autoSkippedRef = useRef(false);
  const autoNextRef = useRef(null);
  const inputRef = useRef(null);
  const typedRef = useRef(false);
  const dockRef = useRef(null);

  const currentEvent = events[qIdx];
  const isAllDone = history.length === events.length && events.length > 0;

  // The flood follows the 30 seconds of each question and drains during the reveal.
  useDanger(QUESTION_TIME - timeLeft, QUESTION_TIME, Boolean(currentEvent) && !questionResult && !isAllDone);
  useEffect(() => {
    if (isAllDone) onSettled();
  }, [isAllDone, onSettled]);

  // The landscape follows the year being picked, then jumps to the true year.
  useEffect(() => {
    const shown = questionResult ? questionResult.actualYear : clampYear(year);
    // While somebody types 1969 they do not want to visit the years 1, 19 and 196 on the way.
    const wait = typedRef.current && !questionResult ? TYPING_PAUSE : 0;
    typedRef.current = false;
    const timer = setTimeout(() => setStage({ world: 'era', year: shown }), wait);
    return () => clearTimeout(timer);
  }, [year, questionResult]);

  useEffect(() => {
    if (!questionResult && !isTouch()) inputRef.current?.select();
  }, [qIdx, questionResult]);

  const submitAnswer = useCallback(
    async (timedOut = false) => {
      if (!currentEvent || questionResult || submitting || isAllDone) return;
      setSubmitting(true);
      setError('');
      try {
        const data = await api('/api/eraly/guess', { runId, eventId: currentEvent.id, year: timedOut ? null : Number(year), timedOut });
        setQuestionResult(data);
        setHistory((prev) => [...prev, { ...data, id: currentEvent.id, title: currentEvent.title }]);
        announce(data);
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
    if (isAllDone || !currentEvent) return undefined;
    return everySecond(() => setTotalElapsed((t) => Math.min(90, t + 1)));
  }, [currentEvent, isAllDone]);

  // The question still open when the 90s are gone. During a reveal that is the next one.
  function skip(timedOut) {
    const [event, ...later] = events.slice(questionResult ? qIdx + 1 : qIdx);
    onSkip(timedOut, { event, later, answered: history.filter((h) => h.guessedYear !== null).length, total: events.length });
  }
  const timeUp = useEffectEvent(() => skip(true));

  // Auto-skip entire Eraly game when 90s total time expires while not yet finished
  useEffect(() => {
    if (isAllDone || autoSkippedRef.current) return;
    if (totalElapsed >= 90) {
      autoSkippedRef.current = true;
      timeUp();
    }
  }, [isAllDone, totalElapsed]);

  const handleNextQuestion = useCallback(() => {
    setQIdx((i) => i + 1);
    setQuestionResult(null);
    setTimeLeft(QUESTION_TIME);
    setYear(START_YEAR);
  }, []);

  // On a phone the answer and the timeline can start below the window: bring them up, and go back for the next question.
  useEffect(() => {
    const behavior = reducedMotion() ? 'auto' : 'smooth';
    if (questionResult) dockRef.current?.scrollIntoView({ block: 'nearest', behavior });
    else window.scrollTo({ top: 0, behavior });
  }, [questionResult]);

  // Auto-advance after a per-question timeout so the player doesn't stay stuck
  useEffect(() => {
    if (!questionResult || questionResult.guessedYear !== null || isAllDone) return;
    if (qIdx + 1 >= events.length) return;
    autoNextRef.current = setTimeout(handleNextQuestion, 1800);
    return () => {
      if (autoNextRef.current) clearTimeout(autoNextRef.current);
    };
  }, [events.length, handleNextQuestion, isAllDone, qIdx, questionResult]);

  // Per-question 30s countdown (stops once this question is answered)
  useEffect(() => {
    if (questionResult || isAllDone || !currentEvent) return undefined;
    return everySecond(() => setTimeLeft((prev) => Math.max(0, prev - 1)));
  }, [currentEvent, isAllDone, questionResult]);

  const timeoutSentRef = useRef(-1);
  useEffect(() => {
    if (questionResult || isAllDone) return;
    if (timeLeft > 0 && timeLeft <= 5) fx('tick');
    if (timeLeft === 0 && !submitting && timeoutSentRef.current !== qIdx) {
      timeoutSentRef.current = qIdx;
      submitAnswer(true);
    }
  }, [isAllDone, qIdx, questionResult, submitAnswer, submitting, timeLeft]);

  const questionsScore = history.reduce((sum, h) => sum + h.score, 0);
  const timerScore = Math.max(0, MAX_TIMER_SCORE - totalElapsed * 2);
  const rawTotal = questionsScore + timerScore; // max 500 (300 + 200)
  const normalizedGauntletScore = Math.round((rawTotal / 500) * 100);

  const bestTotal = questionsScore + (events.length - history.length) * 100 + timerScore;

  if (!currentEvent) {
    return <div className="panel">Loading events…</div>;
  }

  const stepYear = (by) => {
    const to = clampYear(clampYear(year) + by);
    if (eraIndex(to) !== eraIndex(year)) fx('era', { step: eraIndex(to) });
    else fx('key');
    setYear(to);
  };

  const r = questionResult;
  const donePins = history.map((h, i) => ({ year: h.actualYear, label: String(i + 1), tone: 'done', title: `${h.title}, ${h.actualYear}` }));

  return (
    <div className="game eraly">
      <div className="gamebar">
        <div className="gamebar__meters">
          <Count what="Question" at={qIdx + 1} of={events.length} />
          <Meter label="Answers" value={questionsScore} max={300} low={0} />
          <Fuse left={timerScore} max={MAX_TIMER_SCORE} rate={2} burning={!isAllDone} />
          {!isAllDone && <Stake value={Math.round((bestTotal / 500) * 100)} />}
        </div>
        {!r && <Countdown left={timeLeft} />}
        {!isAllDone && <SkipButton onSkip={() => skip(false)} />}
      </div>

      {isAllDone ? (
        <Trip history={history} />
      ) : (
        <div className="panel question" key={qIdx}>
          <h2>{currentEvent.title}</h2>
          <p>{currentEvent.description}</p>
        </div>
      )}

      <div className="eraly__gap" />

      {!r ? (
        <form
          className="dock"
          onSubmit={(e) => {
            e.preventDefault();
            submitAnswer(false);
          }}
        >
          <div className="dock__row">
            <Countdown left={timeLeft} />
            <div className="steps">{[-100, -10, -1].map((by) => <StepButton key={by} by={by} onStep={stepYear} />)}</div>
            <label className="yearbox">
              <span className="sr-only">Year</span>
              <input
                ref={inputRef}
                type="number"
                inputMode="numeric"
                min={1}
                max={LAST_YEAR}
                required
                autoFocus={!isTouch()}
                onFocus={(e) => e.target.select()}
                value={year}
                onChange={(e) => { typedRef.current = true; setYear(e.target.value); fx('key'); }}
              />
              <span className="yearbox__era" key={eraForYear(year).id}>{eraForYear(year).name}</span>
            </label>
            <div className="steps">{[1, 10, 100].map((by) => <StepButton key={by} by={by} onStep={stepYear} />)}</div>
            <button className="btn btn--go dock__go" type="submit" disabled={submitting}>Go</button>
          </div>
          <Timeline year={year} onPick={setYear} pins={donePins} />
          {error && <p className="notice notice--bad">{error}</p>}
        </form>
      ) : (
        <div className="dock" ref={dockRef}>
          <div className={`panel reveal ${r.score >= 50 ? 'result--won' : 'result--lost'}`}>
            <div className="reveal__year">
              <RollingYear from={r.guessedYear ?? START_YEAR} to={r.actualYear} />
              <span>{eraForYear(r.actualYear).name}</span>
            </div>
            <div className="reveal__text">
              <h3>{r.tier}</h3>
              <p>
                {r.diff === null
                  ? 'The 30 seconds ran out.'
                  : r.diff === 0
                  ? 'You hit the exact year.'
                  : `You said ${r.guessedYear}. That is ${years(r.diff)} ${r.guessedYear < r.actualYear ? 'too early' : 'too late'}.`}
              </p>
              {isAllDone && <p>Answers {questionsScore} + time bonus {timerScore} = {rawTotal} of 500</p>}
            </div>
            <div className="result__gain">
              <strong>+{isAllDone ? normalizedGauntletScore : r.score}</strong>
              <span>{isAllDone ? 'to your run' : 'of 100'}</span>
            </div>
            {qIdx + 1 < events.length ? (
              <NextButton onClick={handleNextQuestion}>Next question</NextButton>
            ) : (
              <NextButton onClick={() => onComplete(normalizedGauntletScore, questionsScore > 0)}>Continue</NextButton>
            )}
          </div>
          <Timeline
            year={r.actualYear}
            pins={[
              ...(isAllDone ? donePins.slice(0, -1) : donePins.filter((p) => p.label !== String(qIdx + 1))),
              ...(r.guessedYear !== null && r.diff > 0 ? [{ year: r.guessedYear, label: 'You', tone: 'guess' }] : []),
              { year: r.actualYear, label: String(r.actualYear), tone: 'true' },
            ]}
            bridge={r.guessedYear !== null && r.diff > 0 ? { from: r.guessedYear, to: r.actualYear } : null}
          />
        </div>
      )}
    </div>
  );
}
