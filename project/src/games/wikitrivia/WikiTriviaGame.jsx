import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Hearts, Meter, ResultCard, SkipButton } from '../../components/ui/ui';
import { Fuse, Stake } from '../../components/ui/Tension';
import { useDanger } from '../../hooks/useDanger';
import { usePerch } from '../../hooks/usePerch';
import { burst, burstFrom } from '../../effects/front';
import { loadPicture } from './pixelate';
import { fx, reducedMotion } from '../../effects/fx';
import { api } from '../../utils/api';
import { everySecond } from '../../utils/clock';
import { EventCard, YearPlate } from './EventCard';
import { TONES, formatYear } from './cards';
import { useCarry } from './useCarry';

const MAX_CARD_SCORE = 320;
const MAX_TIMER_SCORE = 180;
const MAX_TIME_SEC = 90;
const SPIN = 420; // ms the year spins before the verdict
const REGRET = 620; // ms a misplaced card stays where it was put
const EDGE = 76; // px from the side of the screen where a carried card scrolls the timeline, less on phones

const DUST = ['#fdf3dc', '#e6cab0', '#a06c48'];
const SPARKLE = ['#fff4b8', '#ffcf3f', '#ffffff'];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default function WikiTriviaGame({ runId, wikiData, onComplete, onSkip, onSettled }) {
  const lives = wikiData.maxAttempts;
  const queue = useMemo(() => wikiData.queue.map((c, i) => ({ ...c, tone: TONES[(i + 1) % TONES.length] })), [wikiData.queue]);
  const worth = MAX_CARD_SCORE / queue.length;

  const [line, setLine] = useState(() => [{ ...wikiData.anchor, tone: TONES[0], verdict: 'given' }]);
  const [dealt, setDealt] = useState(0); // how many cards have left the deck for good
  const [phase, setPhase] = useState('ready'); // 'ready' | 'flying' | 'judging'
  const [aim, setAim] = useState(null); // the gap the card would go into
  const [misses, setMisses] = useState(0);
  const [note, setNote] = useState(null); // { ok, text }
  const [turned, setTurned] = useState(null); // id of the card that shows its story
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState(null); // { won, title, wreck }
  const [counted, setCounted] = useState(false); // the last plate has been seen, so the result may show

  const card = finished ? null : queue[dealt];
  const left = queue.length - dealt;
  const placed = line.filter((c) => c.verdict === 'good').length;
  const ready = phase === 'ready' && !!card;

  const viewRef = useRef(null); // the part of the timeline that fits on the screen
  const rowRef = useRef(null);
  const pileRef = useRef(null);
  const handRef = useRef(null);
  const shelfRef = useRef(null);
  const pileWidth = useRef(0);
  const before = useRef(null); // where the cards were before the timeline changed
  const flight = useRef(null); // the card's way from the deck to the timeline
  const over = useRef(false); // the game was decided or left while an answer was on its way

  useEffect(() => {
    over.current = false;
    return () => { over.current = true; };
  }, []);
  useEffect(() => {
    for (const c of [wikiData.anchor, ...wikiData.queue]) if (c.image) loadPicture(c.image).catch(() => {});
  }, [wikiData]);

  /* ---------- Clock ---------- */
  const finish = useCallback((result) => {
    over.current = true;
    setFinished(result);
    setAim(null);
    onSettled();
  }, [onSettled]);

  const timeUp = useEffectEvent(() => {
    if (over.current) return;
    if (placed === 0) {
      over.current = true;
      onSkip(true, { card, total: queue.length });
      return;
    }
    // Cards that are already in place still count.
    finish({ won: false, title: 'Time’s up', wreck: 'clock' });
    fx('wrong', { title: 'Time’s up!', sub: `${placed} of ${queue.length} in place`, wreck: 'clock' });
  });

  useDanger(elapsed, MAX_TIME_SEC, !finished);
  useEffect(() => {
    if (finished) return undefined;
    let seconds = 0;
    const stop = everySecond(() => {
      setElapsed(++seconds);
      if (seconds < MAX_TIME_SEC) return;
      stop();
      timeUp();
    });
    return stop;
  }, [finished]);

  useEffect(() => {
    if (!finished) return undefined;
    const id = setTimeout(() => setCounted(true), 1000);
    return () => clearTimeout(id);
  }, [finished]);

  /* ---------- Geometry ---------- */
  // Everything is worked out from the resting places of the cards, so an open gap never moves the targets.
  const measure = useCallback(() => {
    const cards = rowRef.current.firstElementChild;
    const first = cards.firstElementChild;
    const gap = Number.parseFloat(getComputedStyle(cards).columnGap);
    const w = first.offsetWidth;
    const box = cards.getBoundingClientRect();
    return { box, w, h: first.firstElementChild.offsetHeight, step: w + gap, gap };
  }, []);
  const slotAt = useCallback((at) => {
    const { box, w, step, gap } = measure();
    return { left: box.left + at * step - gap / 2 - w / 2, top: box.top, width: w };
  }, [measure]);

  const reachFor = useCallback((at) => {
    const view = viewRef.current.getBoundingClientRect();
    const slot = slotAt(at);
    const out = Math.min(0, slot.left - view.left - 40) + Math.max(0, slot.left + slot.width + 40 - view.right);
    viewRef.current.scrollLeft += out;
  }, [slotAt]);

  /* ---------- Playing a card ---------- */
  const flyTo = useCallback(async (at) => {
    const hand = handRef.current;
    const home = pileRef.current.getBoundingClientRect();
    const slot = slotAt(at);
    flight.current = hand.animate(
      { translate: `${slot.left - home.left}px ${slot.top - home.top}px`, rotate: '0deg', scale: 1 },
      { duration: reducedMotion() ? 0 : 170, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' },
    );
    await flight.current.finished;
  }, [slotAt]);

  const remember = (id, at) => {
    before.current = {
      id,
      at,
      lefts: Object.fromEntries([...rowRef.current.querySelectorAll('.stop')].map((el) => [el.dataset.id, el.getBoundingClientRect().left])),
    };
  };

  const place = useCallback(async (at) => {
    if (!ready) return;
    setPhase('flying');
    setAim(at);
    setTurned(null);
    try {
      const answer = api('/api/wikitrivia/place', { runId, cardId: card.id, positionIndex: at });
      const [data] = await Promise.all([answer, flyTo(at)]);
      if (over.current) return;
      const landed = { ...data.card, tone: card.tone };
      const slot = slotAt(at);
      remember(card.id, slot.left);
      // It comes down with a thud: dust at its foot, and the cards next to it jump aside.
      const foot = slot.top + measure().h;
      for (const k of [0.1, 0.35, 0.65, 0.9]) burst(slot.left + slot.width * k, foot, { colors: DUST, count: 5, speed: 26, lift: 6, grav: 40, life: 0.5 });
      if (!reducedMotion()) {
        const beside = rowRef.current.querySelectorAll('.stop__card');
        beside[at - 1]?.animate({ transform: ['none', 'translateX(-14px) rotate(-2deg)', 'none'] }, { duration: 260, easing: 'steps(6)' });
        beside[at]?.animate({ transform: ['none', 'translateX(14px) rotate(2deg)', 'none'] }, { duration: 260, easing: 'steps(6)' });
      }
      setLine((l) => [...l.slice(0, at), { ...landed, verdict: null }, ...l.slice(at)]);
      setAim(null);
      setPhase('judging');
      fx('unveil');
      await wait(reducedMotion() ? 0 : SPIN);
      if (over.current) return;

      const verdict = data.correct ? 'good' : 'bad';
      const year = formatYear(landed.year);
      const missed = misses + (data.correct ? 0 : 1);
      const last = dealt + 1 === queue.length;
      setLine((l) => l.map((c) => (c.id === landed.id ? { ...c, verdict } : c)));
      setMisses(missed);
      setNote(data.correct ? { ok: true, text: `${year}. Right place!` } : { ok: false, text: `It was ${year}. Watch it move to its real place.` });
      const stop = rowRef.current.querySelector(`[data-id="${landed.id}"]`);
      burstFrom(stop, data.correct
        ? { colors: ['#ffcf3f', '#fff4b8', '#4fd17a'], count: 54, spots: 9, speed: 58, lift: 26 }
        : { colors: ['#ff6259', '#7a2338', '#ffcf3f'], count: 24, spots: 8, speed: 36, lift: 20 });

      if (missed >= lives) {
        fx('wrong', { title: 'Out of lives!', sub: `${placed} of ${queue.length} in place`, wreck: 'heart' });
        finish({ won: false, title: 'Out of lives', wreck: 'heart' });
      } else if (last) {
        finish({ won: true, title: missed === 0 ? 'A flawless timeline' : 'Your timeline is complete' });
        const banner = missed === 0 ? ['Flawless!', 'Every card in its place'] : ['Timeline complete!', 'All of history in order'];
        fx(missed === 0 ? 'perfect' : 'correct', { title: banner[0], sub: banner[1], points: `+${Math.round(MAX_CARD_SCORE - missed * worth)}` });
      } else fx(data.correct ? 'correct' : 'wrong');

      if (!data.correct) {
        await wait(reducedMotion() ? 0 : REGRET);
        if (!rowRef.current) return;
        remember(landed.id);
        setLine((l) => [...l].sort((a, b) => a.year - b.year));
        fx('grab');
      }
      setDealt((n) => n + 1);
      setPhase('ready');
    } catch (err) {
      if (over.current) return;
      const hand = handRef.current;
      if (hand) {
        const from = getComputedStyle(hand).translate;
        flight.current?.cancel();
        hand.style.translate = '';
        if (!reducedMotion()) hand.animate([{ translate: from }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' });
      }
      setNote({ ok: false, text: err.message });
      setAim(null);
      setPhase('ready');
    }
  }, [card, dealt, finish, flyTo, lives, measure, misses, placed, queue.length, ready, runId, slotAt, worth]);

  // After the timeline changes, every card glides from where it was to where it belongs.
  useLayoutEffect(() => {
    const was = before.current;
    before.current = null;
    if (!was) return;
    const view = viewRef.current;
    const stops = [...rowRef.current.querySelectorAll('.stop')];
    const own = stops.find((el) => el.dataset.id === was.id);
    const box = own.getBoundingClientRect();
    if (was.at !== undefined) view.scrollLeft += box.left - was.at; // a new card stays right where it was put down
    else {
      const v = view.getBoundingClientRect();
      if (box.left < v.left + 30 || box.right > v.right - 30) view.scrollLeft += box.left + box.width / 2 - v.left - v.width / 2;
    }
    if (reducedMotion()) return;
    for (const el of stops) {
      const from = was.lefts[el.dataset.id];
      const by = from === undefined ? 0 : from - el.getBoundingClientRect().left;
      if (Math.abs(by) < 1) continue;
      const hop = el === own ? [{ translate: `${by}px 0`, zIndex: 3 }, { translate: `${by / 2}px -34px`, zIndex: 3 }, { translate: '0 0', zIndex: 3 }] : [{ translate: `${by}px 0` }, { translate: '0 0' }];
      el.animate(hop, { duration: el === own ? 560 : 420, easing: 'cubic-bezier(.4,0,.2,1)' });
    }
  }, [line]);

  /* ---------- Carrying ---------- */
  const aimed = useRef(null);
  const pointTo = useCallback((at) => {
    if (aimed.current === at) return;
    aimed.current = at;
    setAim(at);
    if (at !== null) fx('era', { step: at });
  }, []);

  // Aims a card at the nearest gap. A small overlap with the row is enough to count as "over the timeline".
  const aimWith = (hand) => {
    const { box, h, step, gap } = measure();
    if (hand.top + hand.height < box.top + h * 0.12 || hand.top > box.top + h) {
      pointTo(null);
      return false;
    }
    const x = hand.left + hand.width / 2 - box.left;
    pointTo(Math.max(0, Math.min(line.length, Math.round((x + gap / 2) / step))));
    return true;
  };

  const trail = useRef(0);
  const { carrying, handlers } = useCarry(handRef, {
    enabled: ready,
    onMove: (hand, dt) => {
      trail.current += dt;
      if (trail.current > 45) {
        trail.current = 0;
        burst(hand.left + Math.random() * hand.width, hand.top + hand.height * (0.75 + Math.random() * 0.25), { colors: SPARKLE, count: 1, speed: 10, lift: -6, grav: 50, size: 1 + Math.round(Math.random()), life: 0.7 });
      }
      if (!aimWith(hand)) return;
      const view = viewRef.current;
      const v = view.getBoundingClientRect();
      const edge = Math.min(EDGE, v.width * 0.12);
      const push = Math.min(0, (hand.x - v.left - edge) / edge) + Math.max(0, (hand.x - v.right + edge) / edge);
      if (push) view.scrollLeft += push * dt * 1.1;
    },
    onDrop: (thrown) => {
      if (aimed.current === null) aimWith(thrown);
      const at = aimed.current;
      aimed.current = null;
      if (at === null) return false;
      place(at);
      return true;
    },
    onCancel: () => {
      pointTo(null);
      setNote({ ok: null, text: 'Let go of the card over the timeline to place it.' });
    },
  });

  // The arrow keys open a gap, Enter drops the card into it.
  useEffect(() => {
    if (!ready || carrying) return undefined;
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof Element && e.target.closest('button, a, input, select')) return;
      const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (by) {
        e.preventDefault();
        const next = aim === null ? Math.floor((line.length + (by > 0 ? 1 : 0)) / 2) : Math.max(0, Math.min(line.length, aim + by));
        pointTo(next);
        reachFor(next);
      } else if ((e.key === 'Enter' || e.key === ' ') && aim !== null) {
        e.preventDefault();
        if (!e.repeat) place(aim);
      } else if (e.key === 'Escape') pointTo(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [aim, carrying, line.length, place, pointTo, reachFor, ready]);
  useEffect(() => { if (aim === null) aimed.current = null; }, [aim]);

  /* ---------- Looking around ---------- */
  // The timeline itself can be pulled sideways with the mouse. Fingers scroll it anyway.
  const pull = useRef(null);
  const pulled = useRef(false);
  const pulling = {
    onPointerDown: (e) => {
      pulled.current = false;
      if (e.pointerType === 'mouse' && e.button === 0 && !e.target.closest('.gap')) pull.current = { x: e.clientX, from: viewRef.current.scrollLeft };
    },
    onPointerMove: (e) => {
      const h = pull.current;
      if (!h) return;
      if (!pulled.current && Math.abs(e.clientX - h.x) < 6) return;
      if (!pulled.current) viewRef.current.setPointerCapture(e.pointerId);
      pulled.current = true;
      viewRef.current.scrollLeft = h.from - (e.clientX - h.x);
    },
    onPointerUp: () => { pull.current = null; },
    onPointerCancel: () => { pull.current = null; },
    onLostPointerCapture: () => { pull.current = null; },
  };
  const turn = (id) => {
    if (pulled.current) return;
    fx('click');
    setTurned((t) => (t === id ? null : id));
  };

  // The hero stands on the shelf beside the deck, when there is room, and later on top of the result.
  usePerch(shelfRef, () => {
    pileWidth.current = pileRef.current?.offsetWidth ?? pileWidth.current;
    const shelf = shelfRef.current.getBoundingClientRect();
    const result = shelfRef.current.previousElementSibling.querySelector('.result')?.getBoundingClientRect();
    const room = (shelf.width - pileWidth.current) / 2;
    // On a phone the result fills the screen, so there is nowhere left to stand.
    return room > (result ? 200 : 64) ? { x: shelf.left + room / 2, y: (result ?? shelf).top } : null;
  }, counted);

  /* ---------- Points ---------- */
  const lost = finished && !finished.won;
  const cardScore = Math.round(lost ? placed * worth : MAX_CARD_SCORE - misses * worth);
  const timerScore = lost ? 0 : Math.max(0, MAX_TIMER_SCORE - elapsed * 2);
  const rawTotal = cardScore + timerScore;
  const normalizedGauntletScore = Math.round((rawTotal / 500) * 100);

  const gapName = (i) => {
    const [a, b] = [line[i - 1], line[i]];
    if (!a) return `Before ${b.title}, ${formatYear(b.year)}`;
    if (!b) return `After ${a.title}, ${formatYear(a.year)}`;
    return `Between ${formatYear(a.year)} and ${formatYear(b.year)}`;
  };
  const hint = finished
    ? 'Pick a card to read its story.'
    : 'Drag the card to its place in time, or pick a plus.';

  return (
    <div className="game wiki">
      <div className="gamebar">
        <div className="gamebar__meters">
          <Hearts left={lives - misses} max={lives} />
          <Meter label="Cards" value={cardScore} max={MAX_CARD_SCORE} />
          <Fuse left={timerScore} max={MAX_TIMER_SCORE} rate={2} burning={!finished} />
          {!finished && <Stake value={normalizedGauntletScore} />}
        </div>
        {!finished && <SkipButton onSkip={() => onSkip(false)} />}
      </div>

      {counted ? (
        <div className="desk desk--done">
          <ResultCard
            won={finished.won}
            title={finished.title}
            parts={[[`${placed} of ${queue.length} cards right`, cardScore], ['Time bonus', timerScore]]}
            total={rawTotal}
            max={500}
            gained={normalizedGauntletScore}
            wreck={finished.wreck}
            next="Continue"
            onNext={() => onComplete(normalizedGauntletScore, finished.won)}
          />
        </div>
      ) : (
        <div className={`desk ${carrying || phase === 'flying' ? 'desk--up' : ''}`}>
          <div className={`pile ${dealt === 0 && phase === 'ready' && !note ? 'pile--deal' : ''}`} ref={pileRef}>
            {Array.from({ length: Math.min(3, left - (card ? 1 : 0)) }, (_, i) => (
              <span className="ecard ecard--back" style={{ '--i': i }} key={i} aria-hidden="true"><b>W</b></span>
            )).reverse()}
            {card && phase !== 'judging' && (
              <div
                key={card.id}
                ref={handRef}
                className={`hand ${carrying ? 'is-carried' : ''} ${dealt === 0 && !carrying && aim === null ? 'hand--nudge' : ''}`}
                {...handlers}
              >
                <EventCard card={card} />
              </div>
            )}
          </div>
          <p className={`placard ${note?.ok ? 'placard--good' : note?.ok === false ? 'placard--bad' : note ? '' : 'placard--idle'}`} role="status">
            {note?.text ?? hint}
          </p>
        </div>
      )}
      <div className="shelf" ref={shelfRef}>
        <span>{counted ? hint : left > 1 ? `${left} cards to place` : left === 1 ? 'Last card' : 'All cards placed'}</span>
      </div>

      <div className={`line ${carrying ? 'line--open' : ''}`} ref={viewRef} {...pulling}>
        <div className={`line__row ${phase === 'judging' ? 'line__row--still' : ''} ${finished?.won ? 'line__row--won' : ''}`} ref={rowRef}>
          <ol className="line__cards" aria-label="Timeline, earliest first">
            {line.map((c, i) => (
              <li key={c.id} data-id={c.id} className={`stop ${aim === null ? '' : i < aim ? 'stop--back' : 'stop--on'} ${c.verdict === 'bad' ? 'stop--bad' : ''}`} style={{ '--i': i }}>
                <div className={`stop__card ${turned === c.id ? 'is-turned' : ''}`} key={String(turned === c.id)}>
                  <EventCard card={c} back={turned === c.id} />
                  <button type="button" className="stop__turn" onClick={() => turn(c.id)} aria-pressed={turned === c.id} aria-label={`${c.title}: ${turned === c.id ? 'show the picture' : 'read the story'}`} />
                </div>
                <YearPlate year={c.year} verdict={c.verdict} />
              </li>
            ))}
          </ol>
          {!finished && Array.from({ length: line.length + 1 }, (_, i) => (
            <button
              key={i}
              type="button"
              className={`gap ${aim === null ? '' : i === aim ? 'is-aimed' : i < aim ? 'gap--back' : 'gap--on'}`}
              style={{ '--i': i }}
              disabled={!ready}
              aria-label={`Place here. ${gapName(i)}`}
              onPointerEnter={(e) => e.pointerType === 'mouse' && !e.buttons && pointTo(i)}
              onPointerLeave={() => !carrying && pointTo(null)}
              onFocus={(e) => e.target.matches(':focus-visible') && pointTo(i)}
              onBlur={() => !carrying && phase === 'ready' && pointTo(null)}
              onClick={() => place(i)}
            >
              <span className="gap__slot" aria-hidden="true">Place here</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
