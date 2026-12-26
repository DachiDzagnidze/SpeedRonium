import { useCallback, useEffect, useRef, useState } from 'react';
import { fx } from '../../../pixel/fx';

const THROW = 140; // ms a card keeps going after a flick
const START = 5; // px of movement that turn a press into a drag

// Where the card is, or where its own speed will have taken it after `ahead` ms.
const boxOf = (h, ahead = 0) => {
  const home = h.el.parentElement.getBoundingClientRect();
  const x = h.x + h.vx * ahead;
  const y = h.y + h.vy * ahead;
  return { left: home.left + x - h.x0, top: home.top + y - h.y0 + window.scrollY - h.scroll, width: home.width, height: home.height, x, y };
};

/**
 * Lets the card in hand be carried with the mouse or a finger. While it moves, `onMove(box, dt)` gets
 * the card's position on screen. Letting go calls `onDrop(box)`, unless the browser took the pointer away.
 * That box is where the card would have ended up a moment later, so a quick flick counts as a throw.
 */
export function useCarry(ref, { enabled, onMove, onDrop, onCancel }) {
  const [carrying, setCarrying] = useState(false);
  const grip = useRef(null);
  const calls = useRef({});
  useEffect(() => { calls.current = { onMove, onDrop, onCancel }; });
  useEffect(() => () => cancelAnimationFrame(grip.current?.raf), []);

  const letGo = useCallback((drop) => {
    const h = grip.current;
    grip.current = null;
    if (!h) return;
    cancelAnimationFrame(h.raf);
    if (!h.moved) return;
    setCarrying(false);
    h.el.style.rotate = '';
    // Without a place to go the card slides back onto the deck.
    if (!(drop && calls.current.onDrop(boxOf(h, THROW)))) {
      h.el.style.translate = '';
      calls.current.onCancel();
    }
  }, []);

  const follow = useCallback(function step(h, now) {
    const dt = Math.min(50, now - h.last);
    h.last = now;
    // The card leans into the movement, like something held by its top edge.
    const lean = Math.max(-14, Math.min(14, (h.x - h.px) * 0.9));
    h.lean += (lean - h.lean) * Math.min(1, dt / 90);
    const fresh = Math.min(1, dt / 50);
    h.vx += ((h.x - h.px) / Math.max(1, dt) - h.vx) * fresh;
    h.vy += ((h.y - h.py) / Math.max(1, dt) - h.vy) * fresh;
    h.px = h.x;
    h.py = h.y;
    h.el.style.translate = `${h.x - h.x0}px ${h.y - h.y0 + window.scrollY - h.scroll}px`;
    h.el.style.rotate = `${h.lean.toFixed(1)}deg`;
    calls.current.onMove(boxOf(h), dt);
    h.raf = requestAnimationFrame((t) => step(h, t));
  }, []);

  return {
    carrying,
    handlers: {
      onPointerDown: (e) => {
        if (!enabled || e.button > 0 || grip.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        grip.current = { el: ref.current, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, vx: 0, vy: 0, scroll: window.scrollY, lean: 0, moved: false };
      },
      onPointerMove: (e) => {
        const h = grip.current;
        if (!h) return;
        h.x = e.clientX;
        h.y = e.clientY;
        if (h.moved || Math.hypot(h.x - h.x0, h.y - h.y0) < START) return;
        h.moved = true;
        h.last = performance.now();
        setCarrying(true);
        fx('grab');
        follow(h, h.last);
      },
      onPointerUp: () => letGo(true),
      onPointerCancel: () => letGo(false),
    },
  };
}
