// Chiptune sound effects made with the Web Audio API, so there are no files to load.
import { onFx, stage } from './fx';
import { getSettings, onSettings } from '../utils/settings';

const KEY = 'chrono-sound';
const loudness = () => 0.16 * (getSettings().volume / 100) ** 1.5; // steps that sound even to the ear
let ctx = null;
let out = null;
let muted = false;
try {
  muted = localStorage.getItem(KEY) === 'off';
} catch {
  // Private mode: sound simply starts on.
}

function chip() {
  if (!ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    out = ctx.createGain();
    out.gain.value = loudness();
    out.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function note(freq, at, len, { type = 'square', vol = 0.5, to } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.setValueAtTime(vol, t + len * 0.6);
  g.gain.linearRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}

// hold: how many samples each value lasts. The longer, the deeper it rumbles.
function noise(at, len, vol = 0.4, hold = 12) {
  const n = Math.floor(ctx.sampleRate * len);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let v = 0;
  for (let i = 0; i < n; i++) {
    if (i % hold === 0) v = Math.random() * 2 - 1; // held samples give the crunchy 8-bit hiss
    d[i] = v * (1 - i / n);
  }
  const s = ctx.createBufferSource();
  const g = ctx.createGain();
  g.gain.value = vol;
  s.buffer = buf;
  s.connect(g).connect(out);
  s.start(ctx.currentTime + at);
}

const run = (freqs, step, len, opt) => freqs.forEach((f, i) => note(f, i * step, len, opt));

// The alarm clock rings from `at` until it breaks at `end`: a crash, its spring, and a sad little tune.
function alarm(at, end) {
  for (let t = at, i = 0; t < end - 0.05; t += 0.045, i++) note(i % 2 ? 1568 : 1245, t, 0.04, { vol: 0.3 });
  noise(end, 0.4, 0.7);
  note(180, end, 0.5, { type: 'triangle', to: 900, vol: 0.8 });
  wail(end + 0.42);
}
function wail(at) {
  [311, 294, 277].forEach((f, i) => note(f, at + i * 0.2, 0.17, { type: 'sawtooth', to: f * 0.94, vol: 0.3 }));
  note(262, at + 0.6, 0.6, { type: 'sawtooth', to: 196, vol: 0.32 });
}

// What a world sounds like when it comes down
const DOOM = {
  rumble: ({ time = 1.8 }) => {
    noise(0, time, 0.55, 90);
    note(48, 0, time, { type: 'triangle', to: 34, vol: 0.9 });
  },
  crash: () => {
    noise(0, 0.5, 0.65, 22);
    note(110, 0, 0.35, { type: 'triangle', to: 36, vol: 1.3 });
  },
  boom: () => {
    noise(0, 0.75, 0.85, 36);
    note(92, 0, 0.6, { type: 'triangle', to: 26, vol: 1.5 });
  },
  planet: () => {
    noise(0, 1.5, 1, 46);
    note(130, 0, 1.3, { type: 'triangle', to: 22, vol: 1.6 });
    for (let i = 0; i < 12; i++) note(900 + Math.random() * 1800, 0.12 + i * 0.07, 0.05, { vol: 0.1 });
  },
  thud: () => {
    note(100, 0, 0.17, { type: 'triangle', to: 40, vol: 1.2 });
    noise(0, 0.1, 0.35, 30);
  },
  fire: () => {
    noise(0, 1.3, 0.3, 5);
    for (let i = 0; i < 12; i++) noise(Math.random() * 1.3, 0.03, 0.4, 8);
  },
  glass: () => {
    noise(0, 0.35, 0.6, 4);
    for (let i = 0; i < 11; i++) note(3900 - i * 190 + Math.random() * 500, i * 0.03, 0.04, { vol: 0.14 });
  },
  bones: () => [700, 520, 610, 440, 560, 380, 470, 330, 420, 290].forEach((f, i) => note(f, i * 0.07 + Math.random() * 0.02, 0.05, { type: 'triangle', to: f * 0.8, vol: 0.9 })),
  zap: () => {
    note(1800, 0, 0.17, { type: 'sawtooth', to: 90, vol: 0.6 });
    noise(0, 0.4, 0.8, 3);
    noise(0.12, 1.1, 0.7, 60);
  },
  thunder: () => noise(0, 1.2, 0.7, 64),
  splash: () => {
    noise(0, 1, 0.55, 7);
    note(160, 0, 0.5, { type: 'triangle', to: 50, vol: 0.8 });
  },
  wind: () => {
    noise(0, 1.9, 0.3, 9);
    note(330, 0, 1.6, { type: 'triangle', to: 210, vol: 0.22 });
  },
  roar: () => {
    note(170, 0, 0.8, { type: 'sawtooth', to: 62, vol: 0.55 });
    note(121, 0.03, 0.8, { type: 'sawtooth', to: 48, vol: 0.5 });
    noise(0, 0.7, 0.4, 26);
  },
  sizzle: () => noise(0, 0.8, 0.35, 2),
  steam: () => noise(0, 0.9, 0.3, 2),
  whistle: () => run([784, 740, 784], 0.2, 0.19, { vol: 0.22 }),
  creak: () => {
    note(92, 0, 0.35, { type: 'sawtooth', to: 138, vol: 0.32 });
    note(120, 0.38, 0.4, { type: 'sawtooth', to: 74, vol: 0.32 });
  },
  clank: () => {
    note(1240, 0, 0.09, { vol: 0.25 });
    note(660, 0, 0.4, { type: 'triangle', to: 610, vol: 0.7 });
    noise(0, 0.08, 0.4);
  },
  pop: () => {
    noise(0, 0.14, 0.4, 6);
    run([1319, 1760, 2093], 0.03, 0.05, { vol: 0.12 });
  },
  laser: () => note(1700, 0, 0.13, { to: 190, vol: 0.24 }),
  beam: () => note(280, 0, 0.5, { type: 'triangle', to: 980, vol: 0.5 }),
  hum: () => {
    note(62, 0, 1.5, { type: 'triangle', to: 70, vol: 1 });
    note(93, 0, 1.5, { type: 'sawtooth', to: 104, vol: 0.14 });
  },
  launch: () => {
    noise(0, 1.5, 0.6, 16);
    note(58, 0, 1.4, { type: 'triangle', to: 230, vol: 0.9 });
  },
  fallin: () => note(1900, 0, 0.5, { type: 'triangle', to: 320, vol: 0.45 }),
  glitch: () => { for (let i = 0; i < 12; i++) note(120 + Math.random() * 1900, i * 0.032, 0.03, { vol: 0.22 }); },
  blip: () => note(1240, 0, 0.03, { vol: 0.14 }),
  error: () => run([440, 330], 0.09, 0.1, { vol: 0.26 }),
  gameover: () => run([523, 494, 466, 440, 415, 392, 330, 262], 0.13, 0.14, { vol: 0.34 }),
  rewind: () => { for (let i = 0; i < 15; i++) note(320 + i * 95 + (i % 2) * 210, i * 0.048, 0.045, { vol: 0.2 }); },
};

const SOUNDS = {
  doom: (detail) => DOOM[detail.sound]?.(detail),
  click: () => note(520, 0, 0.05, { vol: 0.3 }),
  key: () => note(300 + Math.random() * 60, 0, 0.035, { vol: 0.22 }),
  // A letter turning over: the row climbs a scale, and only good letters ring.
  rune: ({ step, state }) => {
    const f = 392 * 2 ** ([0, 2, 4, 7, 9][step] / 12);
    if (state === 'absent') note(f / 3, 0, 0.07, { type: 'triangle', to: f / 4, vol: 0.9 });
    else run(state === 'correct' ? [f, f * 2] : [f], 0.05, 0.09, { vol: state === 'correct' ? 0.4 : 0.32 });
  },
  tick: () => note(880, 0, 0.05, { vol: 0.35 }),
  step: () => run([523, 784], 0.07, 0.09),
  near: ({ heat = 0.3 }) => run([180 + heat * 420, 220 + heat * 620], 0.08, 0.1, { type: 'triangle', vol: 0.9 }),
  correct: () => run([523, 659, 784, 1047], 0.075, 0.12),
  perfect: () => {
    run([523, 659, 784, 1047, 1319, 1568], 0.07, 0.12);
    run([262, 330, 392, 523], 0.105, 0.16, { type: 'triangle', vol: 0.8 });
    note(2093, 0.44, 0.35, { vol: 0.3 });
  },
  wrong: ({ wreck }) => {
    if (wreck === 'clock') {
      alarm(0, 0.7);
      return;
    }
    if (wreck === 'heart') wail(0.75);
    note(220, 0, 0.16, { type: 'sawtooth', to: 130 });
    note(150, 0.17, 0.34, { type: 'sawtooth', to: 55 });
    noise(0, 0.3, 0.5);
  },
  skip: () => {
    note(200, 0, 0.42, { to: 1500, vol: 0.35 });
    noise(0, 0.45, 0.35);
  },
  timeout: () => {
    note(110, 0.26, 0.14, { type: 'triangle', to: 50, vol: 1.2 });
    alarm(0.3, 1.25);
  },
  coin: () => run([988, 1319], 0.06, 0.09, { vol: 0.28 }),
  // One step along the timeline: later eras sound higher.
  era: ({ step = 0 }) => note(262 * 2 ** (step / 7), 0, 0.07, { type: 'triangle', vol: 0.7 }),
  grab: () => note(440, 0, 0.06, { to: 620, vol: 0.25 }),
  unveil: () => {
    note(110, 0, 0.09, { type: 'triangle', to: 70, vol: 1 });
    noise(0.03, 0.16, 0.22);
  },
  pop: () => run([660, 990], 0.04, 0.06, { type: 'triangle', vol: 0.6 }),
  poke: () => note(320, 0, 0.14, { to: 700, vol: 0.3 }),
  trip: () => {
    note(300, 0, 0.3, { type: 'sawtooth', to: 80, vol: 0.45 });
    noise(0, 0.12, 0.3);
  },
  jump: () => note(260, 0, 0.16, { to: 620, vol: 0.3 }),
  roll: () => {
    noise(0, 0.7, 0.3);
    note(90, 0, 0.7, { type: 'triangle', to: 190, vol: 0.7 });
  },
  land: ({ heat = 0.3 }) => {
    note(140, 0, 0.1, { type: 'triangle', to: 60, vol: 1 });
    run([200 + heat * 420, 240 + heat * 620, 280 + heat * 820], 0.07, 0.1, { type: 'triangle', vol: 0.8 });
  },
  // The hero against the glass: a gasp, quick feet, a leap, the crash, and fists that will not wait.
  gasp: () => run([740, 1109], 0.07, 0.09, { type: 'triangle', vol: 0.7 }),
  runup: () => {
    [0.02, 0.1, 0.2, 0.27, 0.34, 0.4, 0.46, 0.51, 0.56].forEach((at, i) => {
      note(150 + i * 12, at, 0.05, { type: 'triangle', to: 70, vol: 0.5 + i * 0.07 });
      noise(at, 0.03, 0.12 + i * 0.02);
    });
    note(240, 0.6, 0.28, { to: 1300, vol: 0.32 });
  },
  splat: () => {
    note(120, 0, 0.26, { type: 'triangle', to: 38, vol: 1.6 });
    noise(0, 0.22, 0.9);
    for (let i = 0; i < 9; i++) note(2200 + Math.random() * 2400, 0.02 + Math.random() * 0.26, 0.035, { vol: 0.16 });
  },
  squeak: ({ up }) => note(up ? 700 : 1250, 0, up ? 0.12 : 0.4, { type: 'triangle', to: up ? 1200 : 760, vol: 0.28 }),
  // Every knock sounds a little higher than the one before it, so the glass seems to give way.
  knock: ({ hurry = 0 }) => {
    note(230 + hurry * 110, 0, 0.07, { type: 'triangle', to: 110, vol: 1.2 });
    noise(0, 0.03, 0.4);
    note(2600 + Math.random() * 900, 0.015, 0.03, { vol: 0.1 });
  },
  slip: () => note(1150, 0, 0.34, { type: 'triangle', to: 420, vol: 0.5 }),
  shatter: () => {
    noise(0, 0.45, 0.8);
    for (let i = 0; i < 14; i++) note(4200 - i * 170 + Math.random() * 500, i * 0.035, 0.045, { vol: 0.14 });
  },
  rankdown: () => run([587, 466, 349], 0.09, 0.12, { type: 'sawtooth', vol: 0.32 }),
  combo: ({ count }) => {
    if (count > 1) run([659, 784, 988, 1175].map((f) => f * (1 + Math.min(count, 8) * 0.06)), 0.05, 0.07, { vol: 0.3 });
  },
  stage: () => run([392, 523, 659], 0.09, 0.12),
  start: () => run([262, 392, 523, 784, 1047], 0.08, 0.13),
  finish: () => {
    run([523, 523, 523, 659, 784, 659, 784, 1047], 0.12, 0.15);
    run([131, 196, 131, 196], 0.24, 0.2, { type: 'triangle', vol: 0.9 });
  },
};

// A heartbeat that starts when the time runs low and races as it runs out.
let beating = false;
function heartbeat() {
  if (stage.danger < 0.7) {
    beating = false;
    return;
  }
  if (!muted && !document.hidden && chip()) {
    note(72, 0, 0.09, { type: 'triangle', to: 44, vol: 1.2 });
    note(62, 0.13, 0.1, { type: 'triangle', to: 38, vol: 0.9 });
  }
  setTimeout(heartbeat, 1050 - Math.min(1, (stage.danger - 0.7) / 0.3) * 640);
}

onFx((kind, detail) => {
  if (kind === 'danger' && detail.level >= 2 && !beating) {
    beating = true;
    heartbeat();
  }
  if (muted || !SOUNDS[kind] || !chip()) return;
  SOUNDS[kind](detail);
});

onSettings(() => { if (out) out.gain.value = loudness(); });

export const isMuted = () => muted;

export function setMuted(value) {
  muted = value;
  try {
    localStorage.setItem(KEY, value ? 'off' : 'on');
  } catch {
    // Not saved, but the choice still applies until the page closes.
  }
}
