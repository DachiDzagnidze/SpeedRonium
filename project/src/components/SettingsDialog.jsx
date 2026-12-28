import { useEffect, useRef, useState } from 'react';
import PixelIcon from './ui/PixelIcon';
import { fx } from '../effects/fx';
import { prefersFlat, setPrefersFlat } from '../games/globle/globeLoader';
import { deviceIsCalm, saveSettings, useSettings } from '../utils/settings';

function Switch({ label, hint, on, disabled, onChange }) {
  return (
    <label className="option">
      <span>{label}{hint && <small>{hint}</small>}</span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        checked={on}
        disabled={disabled}
        onChange={(e) => {
          onChange(e.target.checked);
          fx('click');
        }}
      />
    </label>
  );
}

function useFullScreen() {
  const [full, setFull] = useState(() => Boolean(document.fullscreenElement));
  useEffect(() => {
    const look = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', look);
    return () => document.removeEventListener('fullscreenchange', look);
  }, []);
  const change = (on) => (on ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => {});
  return [full, change];
}

/** Everything applies at once, so there is nothing to save. */
export default function SettingsDialog({ playing, muted, onMute, onClose }) {
  const ref = useRef(null);
  const settings = useSettings();
  const [flat, setFlat] = useState(prefersFlat);
  const [full, setFull] = useFullScreen();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    // The games listen for keys on the window. None of them may hear the ones pressed in here.
    const guard = (e) => { if (!dialog.contains(e.target)) e.stopImmediatePropagation(); };
    window.addEventListener('keydown', guard, true);
    return () => window.removeEventListener('keydown', guard, true);
  }, []);

  const keep = (e) => e.stopPropagation();

  return (
    <dialog
      ref={ref}
      className="settings"
      aria-labelledby="settings-title"
      onClose={onClose}
      onKeyDown={keep}
      onPointerDown={keep}
      onClick={(e) => {
        keep(e);
        if (e.target === ref.current) ref.current.close(); // the dark area around the window
      }}
    >
      <div className="panel settings__box">
        <div className="settings__head">
          <h2 id="settings-title">Settings</h2>
          <button className="btn btn--icon" type="button" onClick={() => ref.current.close()} aria-label="Close settings" title="Close">
            <PixelIcon name="cross" size={18} />
          </button>
        </div>
        {playing && <p className="settings__clock"><PixelIcon name="clock" size={18} /> The clock keeps running.</p>}

        <section>
          <h3>Sound</h3>
          <Switch label="Sound effects" on={!muted} onChange={(on) => onMute(!on)} />
          <label className="option">
            <span>Volume</span>
            <input
              type="range"
              className="slider"
              min="10"
              max="100"
              step="10"
              disabled={muted}
              value={settings.volume}
              style={{ '--at': `${((settings.volume - 10) / 90) * 100}%` }}
              aria-valuetext={`${settings.volume} percent`}
              onChange={(e) => {
                saveSettings({ volume: Number(e.target.value) });
                fx('coin');
              }}
            />
          </label>
        </section>

        <section>
          <h3>Screen</h3>
          <Switch
            label="Fewer animations"
            hint={deviceIsCalm() ? 'Your device asks for this' : 'Calmer, and lighter for slow computers'}
            on={settings.calm || deviceIsCalm()}
            disabled={deviceIsCalm()}
            onChange={(calm) => saveSettings({ calm })}
          />
          <Switch label="Screen shake" on={settings.shake} onChange={(shake) => saveSettings({ shake })} />
          {document.fullscreenEnabled && <Switch label="Full screen" on={full} onChange={setFull} />}
        </section>

        <section>
          <h3>Game</h3>
          <Switch label="Hero comments" hint="Speech bubbles during the run" on={settings.talk} onChange={(talk) => saveSettings({ talk })} />
          <Switch
            label="Flat map in Globle"
            hint="Instead of the 3D globe, from the next game"
            on={flat}
            onChange={(on) => {
              setPrefersFlat(on);
              setFlat(on);
            }}
          />
        </section>
      </div>
    </dialog>
  );
}
