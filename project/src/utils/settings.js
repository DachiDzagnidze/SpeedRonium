// What the player chose in the settings window, kept in this browser.
import { useSyncExternalStore } from 'react';

const KEY = 'chrono-settings';
export const REGIONS = ['Georgia', 'Europe', 'North America', 'Asia', 'South America', 'Africa', 'Oceania'];
const DEFAULTS = {
  volume: 100, // percent
  calm: false, // fewer animations
  shake: true, // the screen shakes on big hits
  talk: true, // the hero comments on the game
  // The last signature on the leaderboard, so that the next one is already filled in
  name: '',
  region: 'Georgia',
};

// Only takes over saved values that still make sense.
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    const next = { ...DEFAULTS };
    for (const key of Object.keys(DEFAULTS)) if (typeof saved[key] === typeof DEFAULTS[key]) next[key] = saved[key];
    next.volume = Math.max(0, Math.min(100, next.volume));
    if (!REGIONS.includes(next.region)) next.region = DEFAULTS.region;
    return next;
  } catch {
    return { ...DEFAULTS };
  }
}

let settings = load();
const listeners = new Set();
const device = window.matchMedia('(prefers-reduced-motion: reduce)');

/** The device itself asks for less motion. That always wins. */
export const deviceIsCalm = () => device.matches;
export const isCalm = () => settings.calm || device.matches;

// CSS follows through html[data-calm].
const mark = () => document.documentElement.toggleAttribute('data-calm', isCalm());
mark();
device.addEventListener('change', mark);

export const getSettings = () => settings;

export function saveSettings(patch) {
  settings = { ...settings, ...patch };
  mark();
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Not saved, but the choice still applies until the page closes.
  }
  for (const cb of [...listeners]) cb(settings);
}

export function onSettings(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export const useSettings = () => useSyncExternalStore(onSettings, getSettings);
