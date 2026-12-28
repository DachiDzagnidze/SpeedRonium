import { useEffect, useRef } from 'react';
import { Engine } from './engine';

export default function Scene() {
  const ref = useRef(null);
  useEffect(() => {
    const engine = new Engine(ref.current);
    return () => engine.destroy();
  }, []);
  return <canvas ref={ref} className="scene" aria-hidden="true" />;
}
