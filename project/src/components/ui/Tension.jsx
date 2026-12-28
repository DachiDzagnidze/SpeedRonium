import { useEffect, useRef } from 'react';
import PixelIcon from './PixelIcon';
import { Rank } from './ui';
import { fx } from '../../effects/fx';
import { burst } from '../../effects/front';
import { computeGameRank } from '../../utils/scoring';

/** Points burning away on a fuse. Each second takes `rate` points off and spits a few sparks. */
export function Fuse({ label = 'Time bonus', left, max, rate, burning = true }) {
  const spark = useRef(null);
  const k = Math.max(0, left / max);
  const heat = k < 0.15 ? 3 : k < 0.4 ? 2 : k < 0.65 ? 1 : 0;

  useEffect(() => {
    if (!burning || left === max || left <= 0) return;
    const b = spark.current?.getBoundingClientRect();
    if (b?.width) burst(b.left + b.width / 2, b.top + b.height / 2, { colors: ['#ffcf3f', '#ff9d5c', '#fdf3dc'], count: 3 + heat * 2, speed: 18, lift: 16, size: 1, life: 0.5 });
  }, [burning, heat, left, max]);

  return (
    <div className={`fuse fuse--${heat} ${burning ? '' : 'fuse--out'}`}>
      <span className="fuse__bomb"><PixelIcon name="bomb" size={30} /></span>
      <span className="fuse__label">{label}</span>
      <span className="fuse__rope" aria-hidden="true">
        <i style={{ width: `${k * 100}%` }}><b ref={spark} /></i>
      </span>
      <strong>{left}</strong>
      {burning && left < max && <em key={left} aria-hidden="true">−{rate}</em>}
    </div>
  );
}

/** The most this game can still pay. Shouts when the rank within reach drops. */
export function Stake({ value, gain = value }) {
  const rank = computeGameRank(gain);
  const before = useRef(rank);
  useEffect(() => {
    if (before.current === rank) return;
    before.current = rank;
    fx('rankdown', { rank });
  }, [rank]);
  return (
    <div className="stake" title="The most you can still win in this game">
      <span>Up for grabs</span>
      <strong key={value}>{value < 0 ? `−${-value}` : `+${value}`}</strong>
      <span className="stake__rank" key={rank}><Rank rank={rank} /></span>
    </div>
  );
}
