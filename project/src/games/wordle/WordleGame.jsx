import { useEffect, useEffectEvent, useRef, useState } from 'react';
import Backdrop from './Backdrop';
import PixelIcon from '../../components/ui/PixelIcon';
import { Meter, ResultCard, SkipButton } from '../../components/ui/ui';
import { Fuse, Stake } from '../../components/ui/Tension';
import { useDanger } from '../../hooks/useDanger';
import { usePerch } from '../../hooks/usePerch';
import { burstFrom } from '../../effects/front';
import { LEDGE_TOP, drawLedge, drawSlab } from './stone';
import { fx, reducedMotion } from '../../effects/fx';
import { api } from '../../utils/api';
import { everySecond } from '../../utils/clock';
import { EMPTY, LENGTH, erase, isFull, pick, step, swap, type } from './draft';

const KEY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

const PAYS = [300, 300, 200, 150, 100, 50]; // points for solving it on each try
const TRIES = PAYS.length;
const MAX_TIMER_SCORE = 200;
const TURN = 170; // ms between two tiles turning over, the same as in the stylesheet
const DRAG = 6; // px of movement that turn a press on a letter into a drag
const SPARKS = { correct: ['#4fd17a', '#d9ffe4', '#fdf3dc'], present: ['#ffcf3f', '#fff4b8'] };
const MEANING = { correct: 'in place', present: 'somewhere else', absent: 'not in the word' };
const CHEERS = ['First try!', 'Genius!', 'Brilliant!', 'Got it!', 'Got it!', 'Phew!'];

// What the hero makes of a guess that was not the word.
function remark(result) {
  const right = result.filter((st) => st === 'correct').length;
  const near = result.filter((st) => st === 'present').length;
  if (right >= 4) return 'One letter off!';
  if (right + near === 0) return 'None of those!';
  if (right === 0) return 'Shuffle them!';
  return right === 1 ? 'One in place!' : `${right} in place!`;
}

export default function WordleGame({ runId, onComplete, onSkip, onSettled }) {
  const [guesses, setGuesses] = useState([]); // [{ word, result }]
  const [seen, setSeen] = useState(0); // how many of them have finished turning over
  const [draft, setDraft] = useState(EMPTY);
  const [drag, setDrag] = useState(null); // { from, over } while a letter is moved along the row
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ending, setEnding] = useState(null); // { won, target, score } as soon as the game is decided
  const finished = ending && seen === guesses.length ? ending : null; // and once the player has seen it
  const locked = submitting || Boolean(ending);
  const gridRef = useRef(null);
  const slabRef = useRef(null);
  const ledgeRef = useRef(null);
  const keysRef = useRef(null);
  const held = useRef(null);

  /* ---------- Clock ---------- */
  useDanger(elapsed, MAX_TIMER_SCORE, !ending);
  useEffect(() => {
    if (ending) onSettled();
  }, [ending, onSettled]);
  const skip = (timedOut) => onSkip(timedOut, { guesses });
  const timeUp = useEffectEvent(() => skip(true));
  useEffect(() => {
    if (ending) return undefined;
    let seconds = 0;
    const stop = everySecond(() => {
      setElapsed(++seconds);
      if (seconds < MAX_TIMER_SCORE) return;
      stop();
      timeUp();
    });
    return stop;
  }, [ending]);

  /* ---------- Trying a word ---------- */
  const rowCells = (row) => [...gridRef.current.children[row].querySelectorAll('.wordle-cell')];

  function complain(text) {
    setError(text);
    if (reducedMotion()) return;
    gridRef.current?.children[guesses.length]?.animate({ transform: ['none', 'translateX(-10px)', 'translateX(10px)', 'translateX(-10px)', 'translateX(10px)', 'none'] }, 350);
  }

  async function submit() {
    if (!isFull(draft)) {
      complain('Fill all five places first');
      return;
    }
    setSubmitting(true);
    try {
      const tries = guesses.length + 1;
      const data = await api('/api/wordle/guess', { runId, guess: draft.cells.join(''), attempt: tries });
      setGuesses([...guesses, { word: data.guess, result: data.result }]);
      setDraft(EMPTY);
      if (data.target) setEnding({ won: data.won, target: data.target, score: data.won ? PAYS[tries - 1] : 0 });
    } catch (err) {
      complain(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const react = useEffectEvent(() => {
    const { result } = guesses.at(-1);
    if (ending?.won) {
      fx(guesses.length <= 3 ? 'perfect' : 'correct', { title: CHEERS[guesses.length - 1], sub: `${ending.target} in ${guesses.length}`, points: `+${ending.score}` });
    } else if (ending) {
      fx('wrong', { title: 'Out of tries!', sub: `The word was ${ending.target}`, wreck: 'heart' });
    } else {
      const hits = result.reduce((n, st) => n + (st === 'correct' ? 2 : st === 'present' ? 1 : 0), 0);
      fx('near', { heat: hits / 10, say: remark(result) });
    }
  });

  // The tiles turn over one by one, each with its own note, and only then the game answers.
  const tries = guesses.length;
  const turnOver = useEffectEvent((i) => {
    const state = guesses.at(-1).result[i];
    fx('rune', { step: i, state });
    if (SPARKS[state]) burstFrom(rowCells(tries - 1)[i], { colors: SPARKS[state], count: state === 'correct' ? 18 : 9, speed: 30 });
  });
  useEffect(() => {
    if (tries === 0) return undefined;
    const pace = reducedMotion() ? 0 : TURN;
    const timers = Array.from({ length: LENGTH }, (_, i) => setTimeout(() => turnOver(i), i * pace + pace));
    timers.push(setTimeout(() => {
      setSeen(tries);
      react();
    }, LENGTH * pace + pace * 2));
    return () => timers.forEach(clearTimeout);
  }, [tries]);

  /* ---------- Writing ---------- */
  function press(key) {
    if (locked) return;
    setError('');
    if (key === 'ENTER') {
      submit();
      return;
    }
    if (key === 'BACK') setDraft(erase);
    else setDraft((d) => type(d, key));
    fx('key');
  }

  const onKeyDown = useEffectEvent((e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    const key = e.key === 'Backspace' ? 'BACK' : e.key.toUpperCase();
    if (by && !locked) setDraft((d) => step(d, by));
    else if (key === 'ENTER' || key === 'BACK' || /^[A-Z]$/.test(key)) {
      press(key);
      if (!reducedMotion()) keysRef.current?.querySelector(`[data-key="${key}"]`)?.animate([{ transform: 'translateY(4px)', filter: 'brightness(1.6)' }, { transform: 'none', filter: 'none' }], { duration: 160, easing: 'steps(4)' });
    } else return;
    e.preventDefault();
  });
  useEffect(() => {
    if (finished) return undefined; // let Enter reach the Continue button
    const listen = (e) => onKeyDown(e);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [finished]);

  /* ---------- Moving letters along the row ---------- */
  function letGo(drop) {
    const h = held.current;
    held.current = null;
    if (!h) return;
    if (!h.moved) {
      if (drop) setDraft((d) => pick(d, h.from));
      return;
    }
    const cells = rowCells(tries);
    const slide = (i, by) => !reducedMotion() && cells[i].animate({ translate: [`${by}px 0`, '0 0'] }, { duration: 180, easing: 'cubic-bezier(.3,1.3,.5,1)' });
    const to = drop ? h.over : h.from;
    h.el.style.translate = '';
    setDrag(null);
    slide(to, h.mids[h.from] + h.dx - h.mids[to]);
    if (to === h.from) return;
    slide(h.from, h.mids[to] - h.mids[h.from]);
    setDraft((d) => swap(d, h.from, to));
    fx('click');
  }

  const place = (i) => ({
    onPointerDown: (e) => {
      if (locked || e.button > 0 || held.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const mids = rowCells(tries).map((el) => el.offsetLeft + el.offsetWidth / 2);
      held.current = { el: e.currentTarget, from: i, over: i, x: e.clientX, dx: 0, mids, moved: false };
    },
    onPointerMove: (e) => {
      const h = held.current;
      if (!h || !draft.cells[h.from]) return;
      h.dx = e.clientX - h.x;
      if (!h.moved && Math.abs(h.dx) < DRAG) return;
      const at = h.mids[h.from] + h.dx;
      const over = h.mids.reduce((best, mid, k) => (Math.abs(mid - at) < Math.abs(h.mids[best] - at) ? k : best), 0);
      if (!h.moved) fx('grab');
      if (!h.moved || over !== h.over) setDrag({ from: h.from, over });
      h.moved = true;
      h.over = over;
      h.el.style.translate = `${h.dx}px -8px`;
    },
    onPointerUp: () => letGo(true),
    onPointerCancel: () => letGo(false),
  });

  /* ---------- The hero's place, beside the stone ---------- */
  usePerch(ledgeRef, () => {
    const slab = slabRef.current.getBoundingClientRect();
    const ledge = ledgeRef.current.getBoundingClientRect();
    const room = slab.left - ledge.left;
    if (room > 90) return { x: ledge.left + room * 0.5, y: ledge.top + LEDGE_TOP * 4 + 4, talk: 'left' };
    // No room on a phone, so there they look over the top of the stone.
    return { x: slab.left + 34, y: slab.top + 34, talk: 'none' };
  }, Boolean(finished));

  /* ---------- What to show ---------- */
  const keyStates = {};
  const weight = { correct: 3, present: 2, absent: 1 };
  for (const { word, result } of guesses.slice(0, seen)) {
    result.forEach((state, i) => {
      if (!(weight[keyStates[word[i]]] >= weight[state])) keyStates[word[i]] = state;
    });
  }

  const timerScore = MAX_TIMER_SCORE - elapsed;
  const wordScore = ending ? ending.score : PAYS[tries];
  const rawTotal = wordScore + timerScore; // max 500 (300 + 200)
  const gained = Math.round((rawTotal / 500) * 100);
  const started = tries > 0 || draft.cells.some(Boolean);
  const message = error
    || (ending ? (seen < tries ? '…' : ending.won ? `${ending.target}!` : `It was ${ending.target}`) : '')
    || (isFull(draft) ? 'Press Enter to try it' : started ? `Try ${tries + 1} of ${TRIES}` : 'Type a word of five letters');

  return (
    <div className="game wordle">
      <div className="gamebar">
        <div className="gamebar__meters">
          <Meter label="Word" value={wordScore} max={300} />
          <Fuse left={timerScore} max={MAX_TIMER_SCORE} rate={1} burning={!ending} />
          {!ending && <Stake value={gained} />}
        </div>
        {!ending && <SkipButton onSkip={() => skip(false)} />}
      </div>

      <div className="slab" ref={slabRef}>
        <Backdrop draw={drawSlab} />
        <div className="wordle-grid" ref={gridRef}>
          {PAYS.map((points, r) => {
            const guess = guesses[r];
            const current = r === tries && !ending;
            const cells = guess ? [...guess.word] : current ? draft.cells : EMPTY.cells;
            const won = ending?.won && r === tries - 1;
            return (
              <div key={r} className={`wordle-row ${current ? 'is-current' : guess && !won ? 'is-used' : ''} ${won ? 'is-won' : ''}`}>
                <PixelIcon name="lantern" size={34} className="lamp" />
                {cells.map((ch, i) => (
                  <div
                    key={i}
                    className={`wordle-cell ${guess ? guess.result[i] : ch ? 'filled' : ''} ${current && draft.at === i ? 'is-next' : ''} ${drag && current ? (drag.from === i ? 'is-held' : drag.over === i ? 'is-target' : '') : ''}`}
                    style={{ '--c': i }}
                    {...(current ? place(i) : null)}
                  >
                    {ch}
                  </div>
                ))}
                <span className="pay" title={`Solving it on try ${r + 1} pays ${points}`}>{points}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="ledge" ref={ledgeRef}>
        <Backdrop draw={drawLedge} />
        <p key={error} className={`sign ${error ? 'sign--bad' : !ending ? 'sign--idle' : ending.won && finished ? 'sign--good' : ''}`} role="status">{message}</p>
      </div>
      <p className="sr-only" role="status">
        {seen > 0 && [...guesses[seen - 1].word].map((ch, i) => `${ch} ${MEANING[guesses[seen - 1].result[i]]}`).join(', ')}
      </p>

      {finished ? (
        <ResultCard
          won={finished.won}
          title={finished.won ? `Solved in ${tries} of ${TRIES}` : `The word was ${finished.target}`}
          parts={[['Word', wordScore], ['Time bonus', timerScore]]}
          total={rawTotal}
          max={500}
          gained={gained}
          wreck={finished.won ? null : 'heart'}
          next="Continue"
          onNext={() => onComplete(gained, finished.won)}
        />
      ) : (
        <div className="kb" ref={keysRef}>
          {KEY_ROWS.map((row) => (
            <div className="kb-row" key={row[0]}>
              {row.map((k) => (
                <button
                  key={k}
                  type="button"
                  data-key={k}
                  className={`kb-key ${keyStates[k] || ''} ${k.length > 1 ? 'kb-key--wide' : ''} ${k === 'ENTER' && isFull(draft) && !locked ? 'kb-key--ready' : ''}`}
                  aria-label={k === 'BACK' ? 'Delete letter' : k === 'ENTER' ? 'Try this word' : k}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => press(k)}
                >
                  {k === 'BACK' ? <PixelIcon name="back" size={22} /> : k === 'ENTER' ? 'Enter' : k}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
