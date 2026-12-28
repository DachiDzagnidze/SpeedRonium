import { useEffect } from 'react';
import Scene from '../../scene/Scene';
import FrontFx from '../../effects/FrontFx';
import HeroBubble from '../HeroBubble';
import PixelIcon from '../ui/PixelIcon';
import { fx, setStage } from '../../effects/fx';
import ErrorPage from './ErrorPage';

const LINES = ['Where are we?', 'This is not the stadium…', 'Hello? Anyone?'];

/** A wrong address: the hero has run all the way to the Moon. */
export default function NotFound() {
  useEffect(() => {
    document.title = 'Page not found — Chrono Trivia';
    setStage({ world: 'moon', running: false, mood: null });
    let n = 0;
    // On a narrow screen the bubble would cover the button.
    const talk = () => { if (window.innerWidth >= 1200) fx('say', { say: LINES[n++ % LINES.length] }); };
    const first = setTimeout(talk, 1600);
    const id = setInterval(talk, 6000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  return (
    <>
      <Scene />
      <HeroBubble />
      <FrontFx />
      <div className="app">
        <ErrorPage code="4@4" mood="lost" title="Lost in time" text="There is no page at this address. It may have moved, or it never existed in any era.">
          <a className="btn btn--go" href={import.meta.env.BASE_URL}><PixelIcon name="home" size={20} /> Back to the game</a>
        </ErrorPage>
      </div>
    </>
  );
}
