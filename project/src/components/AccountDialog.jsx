import { usePlayer } from '../utils/player';
import AccountForm from './AccountForm';
import AccountSettings from './AccountSettings';
import Window from './ui/Window';

/**
 * Signing up and logging in, or the account of whoever is logged in. `onDone` is called after logging in or out.
 * `then` says what follows, for example "and play".
 */
export default function AccountDialog({ then, onDone, onClose }) {
  const player = usePlayer();
  return (
    <Window title={player ? 'Your account' : 'Who is playing?'} onClose={onClose}>
      {player ? <AccountSettings player={player} onLeave={onDone} /> : <AccountForm then={then} onDone={onDone} />}
    </Window>
  );
}
