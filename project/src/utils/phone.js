// What a phone really shows. Its browser slides bars in and out, and its keyboard covers half of the page.
const fingers = window.matchMedia('(pointer: coarse)');

/** True when the player uses fingers. Boxes do not take the focus by themselves then, because that opens the keyboard. */
export const isTouch = () => fingers.matches;

const small = window.matchMedia('(max-width: 720px), (max-height: 500px)');

/** True on screens that phone.css refits: there is no room beside a game. */
export const isSmall = () => small.matches;

const rod = document.createElement('i');
rod.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none';
function tall(unit) {
  rod.style.height = window.CSS?.supports('height', '1svh') ? `100${unit}` : '100vh';
  document.body.append(rod);
  const px = rod.offsetHeight;
  rod.remove();
  return px;
}

/** The size of the page in CSS pixels, with the browser's bars out of the way (`h`) and with all of them on screen (`low`). Scrolling does not change it. */
export const screenSize = () => ({ w: window.innerWidth, h: tall('lvh'), low: tall('svh') });

/**
 * Marks the page with html[data-typing] while the keyboard is open, with the height that is left in --seen.
 * phone.css then folds the games together, so that the box and what belongs to it stay in sight.
 */
export function watchKeyboard() {
  const view = window.visualViewport;
  if (!view) return;
  const root = document.documentElement;
  const look = () => {
    const writes = document.activeElement?.matches('input[type="text"], input[type="number"]');
    const open = Boolean(writes) && isTouch() && view.height * view.scale < tall('svh') - 120;
    const was = root.hasAttribute('data-typing');
    if (open) root.style.setProperty('--seen', `${Math.round(view.height)}px`);
    root.toggleAttribute('data-typing', open);
    // The browser has pushed the page up to show the box. Folded together, everything fits from the top.
    if (open && !was && document.querySelector('.globle, .eraly')) requestAnimationFrame(() => window.scrollTo(0, 0));
  };
  view.addEventListener('resize', look);
  document.addEventListener('focusin', look);
  document.addEventListener('focusout', () => setTimeout(look, 60));
}
