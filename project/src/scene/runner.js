// The little game on the title screen: hop over crates, grab the coins.
import { disc, rect } from '../utils/draw';
import { fx, stage } from '../effects/fx';

const KEY = 'chrono-coins';
const INK = '#14203c';

export function bestCoins() {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export class Runner {
  constructor() {
    this.items = [];
    this.next = 90; // distance to run before the next group appears
    this.up = 0;
    this.vy = 0;
    this.playing = false;
    this.coins = 0;
    this.best = bestCoins();
    this.dizzy = 0;
  }

  get speed() {
    return this.playing ? 24 + Math.min(40, this.coins * 0.8) : 0;
  }

  jump() {
    if (this.up > 0 || this.dizzy > 0) return;
    this.vy = 158;
    this.up = 0.1;
    if (!this.playing) {
      this.playing = true;
      this.coins = 0;
      fx('purse', { coins: 0, best: this.best, playing: true });
    }
    fx('jump');
  }

  leave() {
    if (this.playing) this.bank();
    this.playing = false;
    this.items = [];
    this.next = 90;
  }

  bank() {
    if (this.coins > this.best) {
      this.best = this.coins;
      try {
        localStorage.setItem(KEY, String(this.best));
      } catch {
        // Storage is blocked: the best still counts until the page closes.
      }
    }
  }

  // Air time belongs to the hero everywhere; coins and crates only exist at home.
  update(dt, e) {
    if (this.up > 0 || this.vy > 0) {
      this.up += this.vy * dt;
      this.vy -= 440 * dt;
      if (this.up <= 0) this.up = this.vy = 0;
    }
    this.dizzy = Math.max(0, this.dizzy - dt);
    if (stage.world !== 'home') {
      if (this.items.length || this.playing) this.leave();
      return;
    }
    const move = Math.max(0, e.vel) * dt;
    this.next -= move;
    if (this.next <= 0) {
      const x = e.w + 20;
      const arc = [12, 24, 30, 24, 12].map((y, i) => ({ kind: 'coin', x: x + i * 12, y }));
      const roll = Math.random();
      if (this.playing && roll < 0.62) {
        this.items.push({ kind: 'crate', x: x + 24, y: 0, tall: this.coins > 25 && Math.random() < 0.35 }, ...arc.map((c) => ({ ...c, y: c.y + 6 })));
      } else if (roll < 0.8 && this.playing) this.items.push(...arc);
      else for (let i = 0; i < 4; i++) this.items.push({ kind: 'coin', x: x + i * 12, y: 8 });
      this.next = 118 + Math.random() * 70;
    }
    const hx = e.heroX;
    for (const it of this.items) {
      it.x -= move;
      const dx = Math.abs(it.x - hx);
      if (it.kind === 'coin' && dx < 10 && it.y + 6 > this.up && it.y < this.up + 34) {
        it.gone = true;
        e.sparkle(it.x, e.G + 9 - it.y);
        if (this.playing) {
          this.coins += 1;
          fx('coin');
          fx('purse', { coins: this.coins, best: Math.max(this.best, this.coins), playing: true });
        }
      } else if (it.kind === 'crate' && !it.hit && dx < 9 && this.up < (it.tall ? 17 : 10) && this.playing) {
        it.hit = true;
        this.dizzy = 0.9;
        this.bank();
        e.spill(Math.min(12, this.coins));
        this.coins = 0;
        this.playing = false;
        fx('trip', { say: 'Oof!' });
        fx('purse', { coins: 0, best: this.best, playing: false });
      }
    }
    this.items = this.items.filter((it) => !it.gone && it.x > -30);
  }

  draw(g, e) {
    const base = e.G + 9;
    for (const it of this.items) {
      const x = Math.round(it.x);
      if (it.kind === 'crate') {
        const h = it.tall ? 18 : 11;
        rect(g, 'rgba(20,32,60,0.28)', x - 7, base, 15, 2);
        rect(g, INK, x - 7, base - h - 1, 14, h + 2);
        for (let y = 0; y < h; y += 9) { rect(g, '#c98f55', x - 6, base - h + y, 12, 8); rect(g, '#96613c', x - 6, base - h + y + 6, 12, 2); rect(g, '#e8b880', x - 6, base - h + y, 12, 1); rect(g, '#96613c', x - 1, base - h + y, 2, 8); }
      } else {
        const wide = [6, 4, 2, 4][Math.floor(e.t * 9 + it.x / 14) & 3];
        const y = base - it.y - 6;
        rect(g, INK, x - wide / 2 - 1, y - 1, wide + 2, 9);
        rect(g, '#ffcf3f', x - wide / 2, y, wide, 7);
        if (wide > 3) { rect(g, '#fff4b8', x - wide / 2, y, 1, 6); rect(g, '#c77a1e', x + wide / 2 - 1, y + 1, 1, 6); }
      }
    }
    if (this.dizzy > 0) disc(g, '#ffffff', e.heroX, base - 2, 2);
  }
}
