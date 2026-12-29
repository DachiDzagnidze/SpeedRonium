import { useEffect, useRef } from 'react';
import PixelIcon from './ui/PixelIcon';
import Postcard from './ui/Postcard';
import { Rank } from './ui/ui';
import { loadGlobe } from '../games/globle/globeLoader';
import { GAME_META } from '../utils/scoring';

const RULES = {
  eraly: 'Guess the year of three events. You get 30 seconds each.',
  wordle: 'Find the five-letter word in six tries.',
  chess: 'Solve three puzzles. Each wrong move costs 20 points.',
  wikitrivia: 'Drag each card to its place on the timeline. Three lives.',
  globle: 'Name countries to hunt down the hidden one. Red means close.',
};

// Shown between games while the runner sprints to the next world. The clock is stopped.
export default function StageCard({ prev, nextId, picture, stageNo, total, onDone }) {
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });

  const wait = prev ? 3000 : 2400;

  useEffect(() => {
    if (nextId === 'globle') loadGlobe().catch(() => {});
  }, [nextId]);

  useEffect(() => {
    // Only once: on a slow phone this still hears the first tap in the next game.
    let left = false;
    const leave = () => {
      if (left) return;
      left = true;
      done.current();
    };
    const timer = setTimeout(leave, wait);
    const go = (e) => {
      if (left || e.repeat || e.key === 'Tab') return;
      e.preventDefault();
      leave();
    };
    // Ignore the very click or key press that brought us here. Listen for the finished
    // click, not pointerdown, or the same tap would also land on the game underneath.
    const arm = setTimeout(() => {
      window.addEventListener('keydown', go);
      window.addEventListener('click', go);
    }, 350);
    return () => {
      clearTimeout(timer);
      clearTimeout(arm);
      window.removeEventListener('keydown', go);
      window.removeEventListener('click', go);
    };
  }, [wait]);


  const tone = !prev ? '' : prev.failed ? 'lost' : prev.skipped ? 'skip' : 'clear';
  const headline = { clear: 'Stage clear!', skip: 'Skipped!', lost: 'Knocked out!' }[tone];

  return (
    <div className="stagecard" role="status">
      {prev && (
        <div className={`stagecard__prev stagecard__prev--${tone}`}>
          <span className="stagecard__headline">
            {tone === 'skip' && <PixelIcon name="skip" size={40} />}
            {headline}
          </span>
          <span className="stagecard__score">
            {GAME_META[prev.gameId].name}
            <strong>{prev.skipped ? '−100' : `+${prev.earned}`}</strong>
            <Rank rank={prev.rank} />
          </span>
        </div>
      )}
      <div className="panel stagecard__next">
        <div className="stagecard__picture">
          <Postcard world={picture} px={2} />
          <PixelIcon name={nextId ?? 'trophy'} size={64} className="stagecard__icon" />
        </div>
        {nextId ? (
          <div>
            <p>Stage {stageNo} of {total}</p>
            <h2>{GAME_META[nextId].name}</h2>
            <p>{RULES[nextId]}</p>
          </div>
        ) : (
          <div>
            <h2>Finish line!</h2>
            <p>Adding up your score.</p>
          </div>
        )}
      </div>
      <div className="stagecard__bar" aria-hidden="true"><i style={{ animationDuration: `${wait}ms` }} /></div>
      <p className="stagecard__hint">Tap or press any key to go now</p>
    </div>
  );
}
