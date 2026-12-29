import { useEffect, useRef, useState } from 'react';
import { onFx, stage } from '../effects/fx';
import { isSmall } from '../utils/phone';
import { useSettings } from '../utils/settings';

const LINES = {
  perfect: ['Wow!', 'Unreal!', 'Legend!'],
  correct: ['Yes!', 'Nice one!', 'Got it!'],
  wrong: ['Ouch!', 'Oh no!', 'Oops!'],
  poke: ['Tick tock!', 'Hey!', 'That tickles!', 'Let’s go!'],
  rankdown: ['Rank slipping!', 'Careful!'],
};
const DANGER = { 1: 'Umm… the clock!', 2: 'Hurry!', 3: 'No time left!' };
// Things that can stand in front of the hero, mostly on phones. A bubble without its speaker would only cover them.
const COVER = '.panel, .ecard, .placard, .line, .dock__row, .kb, .slab, .chess-board-wrap';
const hidden = ({ x, y }) => !!document.elementFromPoint(x, y + 24)?.closest(COVER);
// On a small screen the bubble itself can also land on something the player wants to read or tap.
const covers = (el) => {
  if (!isSmall()) return false;
  const b = el.getBoundingClientRect();
  return [0.05, 0.5, 0.95].some((k) => document.elementFromPoint(b.left + b.width * k, b.top + b.height / 2)?.closest(`${COVER}, button, p, h1, .thermo, .question`));
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// What the hero says. It follows their head around the scene.
export default function HeroBubble() {
  const ref = useRef(null);
  const [line, setLine] = useState(null);
  const { talk } = useSettings();

  useEffect(() => {
    let timer;
    let id = 0;
    let until = 0;
    const off = onFx((kind, detail) => {
      let text = detail.say;
      if (!text && kind === 'danger') text = DANGER[detail.level];
      if (!text && LINES[kind]) text = pick(LINES[kind]);
      if (kind === 'leap' || kind === 'stage' || kind === 'skip' || kind === 'timeout' || kind === 'finish' || kind === 'home') {
        clearTimeout(timer);
        setLine(null);
        return;
      }
      if (!text) return;
      const now = performance.now();
      if (detail.soft && now < until) return; // small talk waits for the important lines
      clearTimeout(timer);
      setLine({ text, id: ++id, count: detail.count });
      until = now + 1700;
      timer = setTimeout(() => setLine(null), 1700);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!line) return undefined;
    let raf;
    const follow = () => {
      const el = ref.current;
      if (el) {
        const { away, chest } = stage; // hanging on the screen, they talk in front of their own chest, so it hides none of the game
        const beside = !away && stage.hero.y < 200 && stage.perch?.talk !== 'up'; // no room above the head
        const back = !away && !beside && stage.perch?.talk === 'left';
        const x = away ? chest.x - el.offsetWidth / 2 : beside ? stage.hero.x + 60 : back ? stage.hero.x + 30 - el.offsetWidth : stage.hero.x - 26;
        const y = away ? Math.min(window.innerHeight - el.offsetHeight - 10, chest.y) : beside ? stage.hero.y + 14 : stage.hero.y - el.offsetHeight - 16;
        el.style.transform = `translate(${Math.round(Math.max(8, Math.min(window.innerWidth - el.offsetWidth - 8, x)))}px, ${Math.round(y)}px)`;
        el.classList.toggle('bubble--beside', beside);
        el.classList.toggle('bubble--back', back);
        el.classList.toggle('bubble--glass', away);
        el.style.visibility = (away ? chest.quiet || isSmall() : stage.perch?.talk === 'none' || hidden(stage.hero) || covers(el)) ? 'hidden' : '';
      }
      raf = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(raf);
  }, [line]);

  if (!line || !talk) return null;
  return (
    <div className={`bubble ${line.count ? 'bubble--count' : ''}`} ref={ref} aria-hidden="true">
      <span key={line.id}>{line.text}</span>
    </div>
  );
}
