import { useEffect, useRef } from 'react';
import { burst, mountFront } from './front';

// The canvas in front of everything, and the curtain between two pages. Neither catches the pointer.
export default function FrontFx() {
  const ref = useRef(null);
  const curtain = useRef(null);
  useEffect(() => {
    const off = mountFront(ref.current, curtain.current);
    const press = (e) => {
      if (e.target.closest?.('button:not(:disabled), select')) burst(e.clientX, e.clientY, { count: 9, speed: 34, lift: 14, life: 0.4 });
    };
    window.addEventListener('pointerdown', press, true);
    return () => {
      window.removeEventListener('pointerdown', press, true);
      off();
    };
  }, []);
  return (
    <>
      <canvas ref={ref} className="front" aria-hidden="true" />
      <div ref={curtain} className="curtain" aria-hidden="true" />
    </>
  );
}
