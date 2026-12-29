import { useEffect, useRef, useState } from 'react';
import PixelIcon from './PixelIcon';
import Wreck from './Wreck';
import { useInSight } from '../../hooks/useInSight';
import { getRankColorClass } from '../../utils/scoring';

export function Rank({ rank, big = false }) {
  return <span className={`rank ${getRankColorClass(rank)} ${big ? 'rank--big' : ''}`}>{rank}</span>;
}

// Points left, drawn as a row of blocks that disappear one at a time.
export function Meter({ label, value, max, blocks = 10, low = 0.4 }) {
  const lit = Math.ceil((value / max) * blocks);
  const before = useRef(value);
  const [change, setChange] = useState(null);
  useEffect(() => {
    const by = value - before.current;
    before.current = value;
    if (by) setChange({ by, id: performance.now() });
  }, [value]);
  return (
    <div className={`meter ${value / max < low ? 'meter--low' : ''}`}>
      {change && <em key={change.id} className={change.by > 0 ? 'is-up' : ''} aria-hidden="true">{change.by > 0 ? `+${change.by}` : `−${-change.by}`}</em>}
      <span className="meter__label">{label}</span>
      <span className="meter__blocks" aria-hidden="true">
        {Array.from({ length: blocks }, (_, i) => <i key={i} className={i < lit ? 'on' : ''} />)}
      </span>
      <strong>{value}</strong>
    </div>
  );
}

/** How far along a game is: "Question 1 of 3", and only "1 of 3" where room is short. */
export function Count({ of: total, at, what }) {
  return <span className="chip"><span className="chip__what">{what}</span> {at} of {total}</span>;
}

export function Hearts({ left, max }) {
  return (
    <div className="hearts" role="img" aria-label={`${left} of ${max} chances left`}>
      {Array.from({ length: max }, (_, i) => (
        <PixelIcon key={i} name="heart" size={22} className={i < left ? 'heart' : 'heart heart--gone'} />
      ))}
    </div>
  );
}

export function SkipButton({ onSkip }) {
  return (
    <button className="btn btn--skip" type="button" onClick={onSkip} title="Skip this game: rank F and −100 points">
      Skip <PixelIcon name="skip" size={15} />
    </button>
  );
}

// Takes focus when it appears, so Enter moves a run along without the mouse.
export function NextButton({ children, onClick }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <button
      ref={ref}
      type="button"
      className="btn btn--go btn--wide"
      onKeyDown={(e) => e.repeat && e.preventDefault()}
      onClick={onClick}
    >
      {children} <PixelIcon name="play" size={15} />
    </button>
  );
}

// End-of-game card: what happened, how the points add up, and the way forward.
// `wreck` puts a broken 'clock' or 'heart' beside a lost game.
export function ResultCard({ won, title, parts, total, max, gained, wreck, children, next, onNext }) {
  const ref = useRef(null);
  useInSight(ref);
  return (
    <div ref={ref} className={`panel result ${won ? 'result--won' : 'result--lost'}`}>
      <div className="result__row">
        {wreck && <Wreck kind={wreck} still className="result__wreck" />}
        <div>
          <h3 className="result__title">{title}</h3>
          <dl className="sums">
            {parts.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
            {total !== undefined && <div className="sums__total"><dt>Total</dt><dd>{total} / {max}</dd></div>}
          </dl>
        </div>
        <div className="result__gain">
          <strong>+{gained}</strong>
          <span>of 100</span>
        </div>
      </div>
      {children}
      <NextButton onClick={onNext}>{next}</NextButton>
    </div>
  );
}
