import { useEffect, useRef, useState } from 'react';
import PixelIcon from './PixelIcon';
import { Rank } from './ui';
import { fx, onFx, reducedMotion } from '../../effects/fx';
import { flyCoins } from '../../effects/front';
import { isSmall } from '../../utils/phone';

/** The run's score. It rolls to its new value, and wins arrive as a stream of coins. */
export function ScorePlate({ score, rank }) {
  const [shown, setShown] = useState(score);
  const [pop, setPop] = useState(null);
  const plate = useRef(null);
  const was = useRef(score);

  useEffect(() => {
    const from = was.current;
    const change = score - from;
    if (!change) return undefined;
    was.current = score;
    if (Math.abs(change) >= 5 || !isSmall()) setPop({ change, id: performance.now() }); // a phone does not count every second
    if (reducedMotion() || Math.abs(change) < 5) {
      setShown(score);
      return undefined;
    }
    if (change > 0) flyCoins(document.querySelector('.stagecard__score'), plate.current, Math.min(12, Math.ceil(change / 8)), () => fx('coin'));
    let step = change > 0 ? -14 : 0; // give the coins time to arrive
    const id = setInterval(() => {
      step += 1;
      if (step > 0) setShown(Math.round(from + (change * step) / 20));
      if (step >= 20) clearInterval(id);
    }, 40);
    return () => {
      clearInterval(id);
      setShown(score);
    };
  }, [score]);

  return (
    <div ref={plate} className={`plate score ${pop ? (pop.change > 0 ? 'score--up' : 'score--down') : ''}`}>
      <PixelIcon name="coin" size={22} />
      <strong>{shown}</strong>
      <span>points</span>
      <span className="score__rank" key={rank}><Rank rank={rank} /></span>
      {pop && <em key={pop.id} aria-hidden="true">{pop.change > 0 ? `+${pop.change}` : `−${-pop.change}`}</em>}
    </div>
  );
}

/** Right answers in a row, on fire. */
export function Combo() {
  const [count, setCount] = useState(0);
  useEffect(() => onFx((kind, detail) => kind === 'combo' && setCount(detail.count)), []);
  if (count < 2) return null;
  return (
    <div className={`combo combo--${Math.min(4, count)}`} title={`${count} right answers in a row`}>
      <PixelIcon name="fire" size={30} />
      <strong key={count}>{count}<span> in a row</span></strong>
    </div>
  );
}
