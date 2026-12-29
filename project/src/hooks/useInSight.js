import { useEffect } from 'react';
import { reducedMotion } from '../effects/fx';

/** On a phone a result can open below the window. Once the player has seen what happened, slide it up, and follow it if it grows. */
export function useInSight(ref, shown = true) {
  useEffect(() => {
    const el = ref.current;
    if (!shown || !el) return undefined;
    const grow = new ResizeObserver(() => el.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }));
    const timer = setTimeout(() => grow.observe(el), 700); // it reports the first size too
    return () => {
      clearTimeout(timer);
      grow.disconnect();
    };
  }, [ref, shown]);
}
