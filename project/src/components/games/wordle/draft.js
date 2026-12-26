// The word being written: five places, and the place the next letter goes to (5 when the row is full).
export const LENGTH = 5;
export const EMPTY = { cells: Array(LENGTH).fill(''), at: 0 };

const nextEmpty = (cells, from) => {
  for (let i = 1; i < LENGTH; i++) if (!cells[(from + i) % LENGTH]) return (from + i) % LENGTH;
  return LENGTH;
};

export const isFull = ({ cells }) => cells.every(Boolean);

export function type(draft, letter) {
  if (draft.at === LENGTH) return draft;
  const cells = draft.cells.with(draft.at, letter);
  return { cells, at: nextEmpty(cells, draft.at) };
}

/** Clears the chosen place, else the nearest letter before it, else the last letter of the row. */
export function erase({ cells, at }) {
  let k = Math.min(at, LENGTH - 1);
  while (k >= 0 && !cells[k]) k--;
  if (k < 0) k = Math.max(0, cells.findLastIndex(Boolean));
  return { cells: cells.with(k, ''), at: k };
}

export const pick = (draft, at) => ({ ...draft, at });
export const step = (draft, by) => pick(draft, Math.max(0, Math.min(LENGTH - 1, draft.at + by)));

export function swap({ cells }, a, b) {
  const next = cells.with(a, cells[b]).with(b, cells[a]);
  return { cells: next, at: next.every(Boolean) ? LENGTH : next.indexOf('') };
}
