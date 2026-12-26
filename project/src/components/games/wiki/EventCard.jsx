import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { loadPicture, pixelArt, readyPicture } from '../../../pixel/pixelate';
import { emblem } from '../../../pixel/emblems';
import { formatYear } from './cards';

const ART = 2; // CSS pixels per art pixel
const NARROW = 0.74; // pictures keep their own shape between these two
const WIDE = 1.7;

function Picture({ card }) {
  const box = useRef(null);
  const canvas = useRef(null);
  const [img, setImg] = useState(() => readyPicture(card.image));

  useEffect(() => {
    if (img || !card.image) return undefined;
    let gone = false;
    loadPicture(card.image).then((found) => !gone && setImg(found)).catch(() => {}); // the emblem stays
    return () => { gone = true; };
  }, [card.image, img]);

  useLayoutEffect(() => {
    const paint = () => {
      const { clientWidth, clientHeight } = box.current;
      if (clientWidth < 20 || clientHeight < 20) return;
      const shape = img ? Math.max(NARROW, Math.min(WIDE, img.naturalWidth / img.naturalHeight)) : 1.35;
      const w = Math.floor(Math.min(clientWidth, clientHeight * shape) / ART);
      const h = Math.floor(Math.min(clientHeight, clientWidth / shape) / ART);
      const el = canvas.current;
      if (el.width === w && el.height === h && el.dataset.of === String(!!img)) return;
      const tone = getComputedStyle(box.current);
      el.width = w;
      el.height = h;
      el.dataset.of = String(!!img);
      el.style.width = `${w * ART}px`;
      el.style.height = `${h * ART}px`;
      const art = img
        ? pixelArt(img, w, h, tone.getPropertyValue('--lit').trim())
        : emblem(card.icon, w, h, tone.getPropertyValue('--low').trim(), tone.getPropertyValue('--lit').trim());
      el.getContext('2d').drawImage(art, 0, 0);
    };
    paint();
    const watch = new ResizeObserver(paint);
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [card.icon, img]);

  return <div className="ecard__picture" ref={box}><canvas ref={canvas} aria-hidden="true" /></div>;
}

/** The front shows what happened. The back, for cards on the timeline, tells the story. */
export function EventCard({ card, back = false }) {
  return (
    <div className={`ecard ecard--${card.tone} ${back ? 'ecard--story' : ''}`}>
      <h3>{card.title}</h3>
      {back ? (
        <>
          <p className="ecard__story">{card.summary}</p>
          {card.link && <a href={card.link} target="_blank" rel="noreferrer">Read on Wikipedia</a>}
        </>
      ) : (
        <>
          <p>{card.category}</p>
          {/* A server from before the picture deck sends a short text instead. */}
          {'icon' in card ? <Picture card={card} /> : <p className="ecard__story">{card.summary}</p>}
        </>
      )}
    </div>
  );
}

const scramble = () => String(1000 + Math.floor(Math.random() * 1026));

/** The year on the rail. The digits spin until the verdict is in. */
export function YearPlate({ year, verdict }) {
  const [spin, setSpin] = useState(scramble);
  useEffect(() => {
    if (verdict) return undefined;
    const id = setInterval(() => setSpin(scramble()), 45);
    return () => clearInterval(id);
  }, [verdict]);
  return verdict
    ? <strong className={`yplate yplate--${verdict}`} key={verdict}>{formatYear(year)}</strong>
    : <strong className="yplate yplate--spin" aria-hidden="true">{spin}</strong>;
}
