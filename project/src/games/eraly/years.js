// Where a year sits on the timeline. Every era has its own share of the width, so the crowded
// 20th century gets as much room as the quiet centuries before it.
import { ERAS } from '../../scene/worlds';

export const LAST_YEAR = 2026;

const total = ERAS.reduce((sum, e) => sum + e.wide, 0);
let at = 0;
export const STOPS = ERAS.map((e, i) => {
  const start = at;
  at += e.wide / total;
  return { ...e, until: ERAS[i + 1]?.from ?? LAST_YEAR, start, end: at };
});

export const clampYear = (year) => Math.max(1, Math.min(LAST_YEAR, Math.round(Number(year)) || 1));

const stopOf = (year) => STOPS.findLast((s) => year >= s.from) ?? STOPS[0];

/** 0 at the left end of the timeline, 1 at the right. */
export function placeOf(year) {
  const y = clampYear(year);
  const s = stopOf(y);
  return s.start + ((y - s.from) / (s.until - s.from)) * (s.end - s.start);
}

export function yearAt(place) {
  const k = Math.max(0, Math.min(1, place));
  const s = STOPS.find((e) => k <= e.end) ?? STOPS[STOPS.length - 1];
  return clampYear(s.from + ((k - s.start) / (s.end - s.start)) * (s.until - s.from));
}

export const eraIndex = (year) => STOPS.indexOf(stopOf(clampYear(year)));
