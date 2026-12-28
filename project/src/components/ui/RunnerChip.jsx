import { useEffect, useState } from 'react';
import PixelIcon from './PixelIcon';
import { onFx } from '../../effects/fx';
import { bestCoins } from '../../scene/runner';

// Score line for the coin run on the title screen.
export default function RunnerChip() {
  const [run, setRun] = useState(() => ({ coins: 0, best: bestCoins(), playing: false }));
  useEffect(() => onFx((kind, detail) => kind === 'purse' && setRun(detail)), []);
  return (
    <p className={`purse ${run.playing ? 'is-playing' : ''}`}>
      {run.playing ? (
        <><PixelIcon name="coin" size={24} /> <strong key={run.coins}>{run.coins}</strong></>
      ) : (
        <span><span className="purse__keys">Press Space or tap</span><span className="purse__touch">Tap</span> to jump</span>
      )}
      {run.best > 0 && <span>Best {run.best}</span>}
    </p>
  );
}
