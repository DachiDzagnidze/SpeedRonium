import { useEffect, useEffectEvent } from 'react';
import { setStage } from '../effects/fx';

/**
 * Gives the hero something to stand on, as long as the game is on screen. `find` returns a point in
 * CSS pixels, or null for the usual place on the ground. It is asked again when `ref` changes size,
 * when the page scrolls, and when `scene` changes.
 */
export function usePerch(ref, find, scene) {
  const stand = useEffectEvent(() => ref.current && setStage({ perch: find() }));
  useEffect(() => {
    const again = () => stand();
    again();
    const settle = setTimeout(again, 400);
    const watch = new ResizeObserver(again);
    watch.observe(ref.current);
    window.addEventListener('scroll', again, true);
    window.addEventListener('resize', again);
    return () => {
      clearTimeout(settle);
      watch.disconnect();
      window.removeEventListener('scroll', again, true);
      window.removeEventListener('resize', again);
    };
  }, [ref, scene]);
  useEffect(() => () => setStage({ perch: null }), []);
}
