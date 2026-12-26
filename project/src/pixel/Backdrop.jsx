import { useEffect, useRef } from 'react';

const PX = 4; // the same as --px in the stylesheet

/** Pixel art behind an element, redrawn to fit whenever its size changes. `draw` gets (context, width, height). */
export default function Backdrop({ draw }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const watch = new ResizeObserver(() => {
      canvas.width = Math.max(1, Math.round(canvas.clientWidth / PX));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight / PX));
      draw(canvas.getContext('2d'), canvas.width, canvas.height);
    });
    watch.observe(canvas);
    return () => watch.disconnect();
  }, [draw]);
  return <canvas ref={ref} className="backdrop" aria-hidden="true" />;
}
