import { useEffect, useRef } from 'react';
import { postcard } from '../../scene/pictures';

/** A picture of one world that fills its box. `px` is how many CSS pixels one art pixel takes. */
export default function Postcard({ world, px = 1, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const paint = () => {
      const w = Math.round(canvas.clientWidth / px);
      const h = Math.round(canvas.clientHeight / px);
      if (!w || !h || (canvas.width === w && canvas.height === h && canvas.dataset.world === world)) return;
      canvas.width = w;
      canvas.height = h;
      canvas.dataset.world = world;
      canvas.getContext('2d').drawImage(postcard(world, w, h), 0, 0);
    };
    const watch = new ResizeObserver(paint);
    watch.observe(canvas);
    return () => watch.disconnect();
  }, [px, world]);
  return <canvas ref={ref} className={`postcard ${className}`} aria-hidden="true" />;
}
