import { useEffect, useRef, useState } from 'react';
import PixelIcon from '../ui/PixelIcon';
import { fx } from '../../effects/fx';
import { serverIsUp } from '../../utils/api';
import ErrorPage from './ErrorPage';

const PAGES = {
  offline: { code: '@FF', mood: 'puzzled', title: 'No internet', text: 'Your device is offline. Check the connection, and the race can go on.' },
  away: { code: '5@3', mood: 'asleep', title: 'The server is asleep', text: 'The game server is not answering. It may be restarting, so give it a moment.' },
  fault: { code: '5@@', mood: 'broken', title: 'The server tripped', text: 'Something broke on our side, not yours. Your best scores are safe.' },
};
const EVERY = 4000; // ms between looks whether it is back

/** A run could not start. Keeps looking for the server and says so when it is back. */
export default function ServerTrouble({ kind, onRetry, onHome }) {
  const [back, setBack] = useState(false);
  const [busy, setBusy] = useState(false);
  const [still, setStill] = useState(false);
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; };
  }, []);

  useEffect(() => {
    if (back) return undefined;
    let over = false;
    const look = async () => {
      if (await serverIsUp() && !over) {
        setBack(true);
        fx('correct');
      }
    };
    const id = setInterval(look, EVERY);
    window.addEventListener('online', look);
    return () => {
      over = true;
      clearInterval(id);
      window.removeEventListener('online', look);
    };
  }, [back]);

  async function retry() {
    setBusy(true);
    setStill(false);
    const up = await serverIsUp();
    if (gone.current) return;
    if (up) {
      onRetry();
      return;
    }
    setBack(false);
    setBusy(false);
    setStill(true);
  }

  const page = PAGES[kind];
  return (
    <ErrorPage
      {...page}
      mood={back ? 'lost' : page.mood}
      title={back ? 'And we are back!' : page.title}
      text={back ? 'The server is answering again. Ready when you are.' : still ? 'Still nothing. We keep looking and tell you when it is back.' : page.text}
    >
      <button className="btn btn--go" type="button" onClick={retry} disabled={busy}>
        <PixelIcon name={back ? 'play' : 'again'} size={20} /> {busy ? 'Looking…' : back ? 'Start run' : 'Try again'}
      </button>
      <button className="btn" type="button" onClick={onHome}><PixelIcon name="home" size={20} /> Home</button>
    </ErrorPage>
  );
}
