import { useEffect, useRef, useState } from 'react';
import AnswerPanel from './AnswerPanel';
import Wreck from './ui/Wreck';
import { BREAKS } from '../scene/wreckage';
import { burstFrom } from '../effects/front';
import { useAnswer } from '../hooks/useAnswer';
import { usePerch } from '../hooks/usePerch';
import { fx, reducedMotion } from '../effects/fx';

const WATCH = 1450; // ms after the clock breaks that belong to the world falling apart, before the panel comes in
const STAMP = 620; // ms after the panel until the rank is stamped
const READY = 900; // and until the way on appears, so a key pressed in the heat of the game does not skip this
const GROANS = {
  wordle: ['The forest!', 'All my words!', 'It was so quiet here…'],
  globle: ['THE EARTH!', 'Where do I live now?', 'We only had one!'],
  chess: ['My kingdom!', 'The board! It’s gone!', 'Even the king fell…'],
  eraly: ['History is over!', 'Wrong time to be here!', 'This was not in the books!'],
  wikitrivia: ['Not the dinosaur!', 'My museum!', 'I just dusted that!'],
};

/**
 * The clock ran out on a whole game: it rings, breaks, and the world behind it falls apart (scene/doom.js).
 * Then it shows what the answer was and what the game cost.
 * Nothing moves on by itself here. The run's clock is stopped, so there is time to read.
 */
export default function TimeUp({ entry, recap, runId, nextName, onDone }) {
  const { gameId } = entry;
  const [act, setAct] = useState(() => (reducedMotion() ? 3 : 0)); // 0 ringing, 1 broken, 2 with the panel, 3 ready to go on
  const found = useAnswer(gameId, recap, runId);
  const spot = useRef(null);
  const title = useRef(null);
  const stamp = useRef(null);

  useEffect(() => {
    if (reducedMotion()) return undefined;
    const lines = GROANS[gameId];
    const down = BREAKS * 1000 + WATCH;
    const timers = [
      setTimeout(() => setAct(1), BREAKS * 1000),
      setTimeout(() => fx('say', { say: lines[Math.floor(Math.random() * lines.length)] }), BREAKS * 1000 + 700),
      setTimeout(() => setAct(2), down),
      setTimeout(() => burstFrom(stamp.current, { colors: ['#ff6259', '#fdf3dc', '#ffcf3f'], count: 30, spots: 4, speed: 60, lift: 20 }), down + STAMP + 180),
      setTimeout(() => setAct(3), down + READY),
    ];
    return () => timers.forEach(clearTimeout);
  }, [gameId]);

  // Once the panel is down the hero climbs onto it, if there is room beside the words.
  usePerch(spot, () => {
    const box = spot.current.getBoundingClientRect();
    const room = title.current.firstElementChild.getBoundingClientRect().left - box.left;
    return act > 1 && room > 100 ? { x: box.left + Math.max(62, room / 2), y: box.top + 6, talk: 'up' } : null;
  }, act);

  return (
    <section className={`timeup ${act > 0 ? 'timeup--broken' : ''}`}>
      <div className="timeup__shade" aria-hidden="true" />
      <h1 className="timeup__title" aria-label="Time’s up!" ref={title}>
        <Word text="Time’s" from={0} />
        <Wreck kind="clock" className="timeup__clock" />
        <Word text="up!" from={6} />
      </h1>

      <div className="timeup__spot" ref={spot}>
        {act > 1 && (
          <AnswerPanel
            className="result--lost"
            entry={entry}
            recap={recap}
            found={found}
            sorry="The clock won this round. Shake it off!"
            nextName={nextName}
            onDone={onDone}
            ready={act > 2}
            stamp={stamp}
            wait={STAMP}
          />
        )}
      </div>
    </section>
  );
}

// How far each letter falls out of line when the clock breaks, in pixels and degrees.
const SLUMP = [[10, -7], [-4, 4], [14, -3], [2, 6], [18, 9], [6, -5], [12, 6], [-2, -8], [16, 10]];

function Word({ text, from }) {
  return (
    <span className="timeup__word" aria-hidden="true">
      {[...text].map((ch, i) => (
        <span key={i} style={{ '--i': from + i, '--fall': `${SLUMP[from + i][0]}px`, '--turn': `${SLUMP[from + i][1]}deg` }}><i>{ch}</i></span>
      ))}
    </span>
  );
}
