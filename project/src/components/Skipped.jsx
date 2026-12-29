import { useRef } from 'react';
import AnswerPanel from './AnswerPanel';
import PixelIcon from './ui/PixelIcon';
import { useAnswer } from '../hooks/useAnswer';
import { usePerch } from '../hooks/usePerch';

/** The player skipped a game: what the answer was. The run's clock is stopped, so there is time to read. */
export default function Skipped({ entry, recap, runId, nextName, onDone }) {
  const found = useAnswer(entry.gameId, recap, runId);
  const spot = useRef(null);
  const title = useRef(null);

  // The hero climbs onto the panel, if there is room beside the word.
  usePerch(spot, () => {
    const box = spot.current.getBoundingClientRect();
    return title.current.getBoundingClientRect().left - box.left > 110 ? { x: box.left + 62, y: box.top + 6, talk: 'up' } : null;
  });

  return (
    <section className="timeup skipped">
      <h1 className="stagecard__headline" ref={title}><PixelIcon name="skip" size={40} /> Skipped!</h1>
      <div className="timeup__spot" ref={spot}>
        <AnswerPanel entry={entry} recap={recap} found={found} sorry="The answer did not arrive. On to the next one!" nextName={nextName} onDone={onDone} />
      </div>
    </section>
  );
}
