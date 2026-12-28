import { useEffect } from 'react';
import { setDanger } from '../effects/fx';

/** Tells the world how many of the `total` seconds are used. It calms down whenever the clock stops. */
export function useDanger(used, total, running) {
  useEffect(() => {
    if (running) setDanger(used / total, Math.max(0, total - used));
    else setDanger(0);
  }, [running, total, used]);
  useEffect(() => () => setDanger(0), []);
}
