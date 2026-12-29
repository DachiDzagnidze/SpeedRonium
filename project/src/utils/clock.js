/**
 * Calls `tick` once for every second that passes and gives back a function that stops it.
 * A phone that is locked or shows another app puts the page to sleep. The seconds it missed are made up for
 * as soon as it wakes, so nobody can stop the clock that way.
 */
export function everySecond(tick) {
  const start = Date.now();
  let done = 0;
  let running = true;
  const id = setInterval(() => {
    // Timers come a few milliseconds early now and then.
    for (const due = Math.floor((Date.now() - start + 50) / 1000); running && done < due; done += 1) tick();
  }, 1000);
  return () => {
    running = false;
    clearInterval(id);
  };
}
