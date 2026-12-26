import { useEffect, useRef } from 'react';
import { Glass } from './glass';

// The inside of the player's screen, where the hero ends up when the time is nearly gone. It never catches the pointer.
export default function GlassFx() {
  const ref = useRef(null);
  useEffect(() => {
    const glass = new Glass(ref.current);
    return () => glass.destroy();
  }, []);
  return <canvas ref={ref} className="glass" aria-hidden="true" />;
}
