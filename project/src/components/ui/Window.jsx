import { useEffect, useRef } from 'react';
import { isTouch } from '../../utils/phone';
import PixelIcon from './PixelIcon';

/** A window over the page. Escape, the cross and a click beside it close it. */
export default function Window({ title, onClose, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    // On a phone this would open the keyboard before anything has been read.
    if (!isTouch()) dialog.querySelector('input:is([type="text"], [type="email"])')?.focus();
    // The games listen for keys on the window. None of them may hear the ones pressed in here.
    const guard = (e) => { if (!dialog.contains(e.target)) e.stopImmediatePropagation(); };
    window.addEventListener('keydown', guard, true);
    return () => window.removeEventListener('keydown', guard, true);
  }, []);

  const keep = (e) => e.stopPropagation();

  return (
    <dialog
      ref={ref}
      className="window"
      aria-labelledby="window-title"
      onClose={onClose}
      onKeyDown={keep}
      onPointerDown={keep}
      onClick={(e) => {
        keep(e);
        if (e.target === ref.current) ref.current.close(); // the dark area around the window
      }}
    >
      <div className="panel window__box">
        <div className="window__head">
          <h2 id="window-title">{title}</h2>
          <button className="btn btn--icon" type="button" onClick={() => ref.current.close()} aria-label="Close" title="Close">
            <PixelIcon name="cross" size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
