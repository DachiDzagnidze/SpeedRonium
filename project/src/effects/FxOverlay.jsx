import { useEffect, useState } from 'react';
import Wreck from '../components/ui/Wreck';
import { onFx } from './fx';
import { getSettings } from '../utils/settings';

const HOLD = { perfect: 1700, correct: 1350, near: 1200, wrong: 1350 };
const HOLD_WRECK = 1550; // with a clock or a heart that breaks on it

// What stands on the screen feels it too when something big hits the ground.
function jolt(shake) {
  const far = Math.min(9, shake * 16);
  const at = (x, y) => ({ translate: `${x * far}px ${y * far}px` });
  for (const el of document.querySelectorAll('.game > :not(.away), .timeup__title, .timeup__spot')) {
    el.animate([at(0, 0), at(0.4, 1), at(-0.8, -0.7), at(0.7, 0.4), at(-0.3, -0.2), at(0, 0)], { duration: 200 + shake * 260, easing: 'steps(6)' });
  }
}

// The race-flag band that slams across the screen after an answer.
export default function FxOverlay() {
  const [band, setBand] = useState(null);

  useEffect(() => {
    let timer;
    let id = 0;
    const off = onFx((kind, detail) => {
      if (kind === 'doom') {
        if (detail.shake >= 0.2 && getSettings().shake) jolt(detail.shake);
        return;
      }
      if (kind === 'stage' || kind === 'skip' || kind === 'timeout' || kind === 'finish') {
        clearTimeout(timer);
        setBand(null);
        return;
      }
      if (!detail.title || !HOLD[kind]) return;
      clearTimeout(timer);
      const hold = detail.wreck ? HOLD_WRECK : HOLD[kind];
      setBand({ ...detail, kind, hold, id: ++id });
      timer = setTimeout(() => setBand(null), hold);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);

  return (
    <>
      <div className="sr-only" role="status">
        {band ? [band.title, band.sub, band.points].filter(Boolean).join('. ') : ''}
      </div>
      {band && (
        <div className={`band band--${band.kind}`} key={band.id} style={{ '--hold': `${band.hold}ms` }} aria-hidden="true">
          <div className="band__flag" />
          <div className="band__body">
            {band.wreck && <Wreck kind={band.wreck} from={0.55} className="band__wreck" />}
            <span className="band__title">
              {[...band.title].map((ch, i) => (
                <span key={i} style={{ '--i': i }}>{ch === ' ' ? '\u00a0' : ch}</span>
              ))}
            </span>
            {band.points && <span className="band__points">{band.points}</span>}
            {band.sub && <span className="band__sub">{band.sub}</span>}
          </div>
          <div className="band__flag band__flag--low" />
        </div>
      )}
    </>
  );
}
