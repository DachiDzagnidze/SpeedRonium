import { useEffect, useRef, useState } from 'react';
import { fx } from '../effects/fx';
import { isTouch } from '../utils/phone';
import { changeAccount, logOut } from '../utils/player';
import { REGIONS } from '../utils/settings';
import PasswordInput from './ui/PasswordInput';
import PixelIcon from './ui/PixelIcon';
import { Rank } from './ui/ui';

// The forms behind the "Change" buttons. `password` asks for the current one too.
const FORMS = {
  region: { title: 'Change region', button: 'Save region', done: 'Your region is changed, also on the leaderboard.' },
  email: { title: 'Change email', button: 'Save email', done: 'Your email is changed.', password: true },
  password: { title: 'Change password', button: 'Save password', done: 'Your password is changed. Other devices are logged out.', password: true },
  delete: { title: 'Delete account', button: 'Delete for ever', password: true },
};

function ChangeForm({ what, player, onDone, onBack }) {
  const { title, button, done, password: asks } = FORMS[what];
  const [value, setValue] = useState(what === 'region' ? player.region : '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    if (!isTouch()) ref.current.querySelector('input, select')?.focus();
  }, []);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await changeAccount(what, { [what === 'password' ? 'newPassword' : what]: value, ...(asks && { password }) });
      onDone(done);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="account" ref={ref} onSubmit={submit}>
      <h3>{title}</h3>
      {what === 'delete' && <p>Your account, your email and your score are deleted. Nobody can bring them back.</p>}
      {asks && <PasswordInput label={what === 'delete' ? 'Password' : 'Current password'} value={password} onChange={setPassword} />}
      {what === 'email' && (
        <input type="email" className="input" name="email" placeholder="New email" aria-label="New email" autoComplete="email" maxLength={254} required value={value} onChange={(e) => setValue(e.target.value)} />
      )}
      {what === 'password' && <PasswordInput name="new-password" label="New password" value={value} onChange={setValue} fresh />}
      {what === 'region' && (
        <select className="input" aria-label="Region" value={value} onChange={(e) => setValue(e.target.value)}>
          {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      )}
      {error && <p className="notice notice--bad" role="alert">{error}</p>}
      <div className="account__buttons">
        <button className="btn" type="button" onClick={onBack}>Back</button>
        <button className={`btn ${what === 'delete' ? 'btn--skip' : 'btn--go'}`} type="submit" disabled={busy || (what !== 'delete' && !value.trim()) || (asks && !password)}>
          {busy ? 'One moment…' : button}
        </button>
      </div>
    </form>
  );
}

/** Who is logged in, and everything they can change about it. `onLeave` is called when nobody is logged in any more. */
export default function AccountSettings({ player, onLeave }) {
  const [form, setForm] = useState(null); // a key of FORMS
  const [news, setNews] = useState(null); // { text, bad }

  function open(what) {
    setForm(what);
    setNews(null);
    fx('click');
  }

  function finish(text) {
    if (form === 'delete') {
      onLeave();
      return;
    }
    setForm(null);
    setNews({ text });
  }

  const fail = (err) => setNews({ text: err.message, bad: true });

  if (form) return <ChangeForm key={form} what={form} player={player} onDone={finish} onBack={() => setForm(null)} />;

  return (
    <div className="profile">
      <div className="profile__head">
        <strong>{player.name}</strong>
        {player.best
          ? <p><PixelIcon name="trophy" size={18} /> Best run {player.best.score} <Rank rank={player.best.rank} /> Number {player.best.place} in the world</p>
          : <p>No run saved yet.</p>}
      </div>
      {news && <p className={`notice notice--${news.bad ? 'bad' : 'good'}`} role={news.bad ? 'alert' : 'status'}>{news.text}</p>}
      <ul>
        {[['region', 'Region', player.region], ['email', 'Email', player.email, 'Only you can see it'], ['password', 'Password', '••••••••']].map(([what, label, value, hint]) => (
          <li key={what} className="option">
            <span><small>{label}{hint && ` (${hint.toLowerCase()})`}</small>{value}</span>
            <button className="tab" type="button" aria-label={FORMS[what].title} onClick={() => open(what)}>Change</button>
          </li>
        ))}
        <li className="option">
          <span><small>Other devices</small>Where you logged in before</span>
          <button className="tab" type="button" aria-label="Log out other devices" onClick={() => changeAccount('leave-others').then(() => setNews({ text: 'All other devices are logged out.' }), fail)}>Log out all</button>
        </li>
      </ul>
      <div className="account__buttons">
        <button className="btn" type="button" onClick={() => logOut().then(onLeave, fail)}>Log out</button>
        <button className="tab profile__delete" type="button" onClick={() => open('delete')}>Delete account</button>
      </div>
    </div>
  );
}
