import { useState } from 'react';
import { fx } from '../effects/fx';
import { logIn, signUp } from '../utils/player';
import { REGIONS, getSettings } from '../utils/settings';
import PasswordInput from './ui/PasswordInput';

/** Makes an account or logs in to one. `then` says what else happens after that, for example "and play". */
export default function AccountForm({ then = '', onDone }) {
  const [isNew, setIsNew] = useState(() => !getSettings().member);
  const [name, setName] = useState(() => getSettings().name);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [region, setRegion] = useState(() => getSettings().region);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function turnTo(next) {
    setIsNew(next);
    setError('');
    fx('click');
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await (isNew ? signUp(name, email, password, region) : logIn(name, password));
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="account" onSubmit={submit}>
      <div className="account__tabs">
        <button type="button" className="tab" aria-pressed={isNew} onClick={() => turnTo(true)}>New player</button>
        <button type="button" className="tab" aria-pressed={!isNew} onClick={() => turnTo(false)}>Log in</button>
      </div>
      <input
        type="text"
        className="input"
        name="username"
        placeholder={isNew ? 'Nickname' : 'Nickname or email'}
        aria-label={isNew ? 'Nickname' : 'Nickname or email'}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={isNew ? 20 : 254}
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {isNew && (
        <input
          type="email"
          className="input"
          name="email"
          placeholder="Email"
          aria-label="Email"
          autoComplete="email"
          maxLength={254}
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      )}
      <PasswordInput value={password} onChange={setPassword} fresh={isNew} />
      {isNew && (
        <select className="input" aria-label="Region" value={region} onChange={(e) => setRegion(e.target.value)}>
          {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      )}
      <button className="btn btn--go" type="submit" disabled={busy || !name.trim() || !password || (isNew && !email.trim())}>
        {busy ? 'One moment…' : `${isNew ? 'Sign up' : 'Log in'} ${then}`}
      </button>
      {error && <p className="notice notice--bad" role="alert">{error}</p>}
      {isNew && <p className="account__note">Nobody else sees your email. Remember your password, it cannot be reset yet.</p>}
    </form>
  );
}
