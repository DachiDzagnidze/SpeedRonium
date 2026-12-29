import { useState } from 'react';

/** A password box that can show what is typed. `fresh` is for a password that is just being made up. */
export default function PasswordInput({ name = 'password', label = 'Password', value, onChange, fresh = false }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="account__password">
      <input
        type={visible ? 'text' : 'password'}
        className="input"
        name={name}
        placeholder={fresh ? `${label} (6 or more)` : label}
        aria-label={label}
        autoComplete={fresh ? 'new-password' : 'current-password'}
        autoCapitalize="none"
        spellCheck={false}
        minLength={fresh ? 6 : undefined}
        maxLength={100}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button type="button" className="account__peek" aria-pressed={visible} aria-label={`Show: ${label}`} onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>
    </div>
  );
}
