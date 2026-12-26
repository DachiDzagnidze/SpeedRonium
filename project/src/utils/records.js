// Personal bests, kept in this browser.
const KEY = 'chrono-records';

export function loadRecords() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    if (r && typeof r === 'object') return { best: r.best || null, games: r.games || {}, runs: r.runs || 0 };
  } catch {
    // Missing or unreadable: start fresh.
  }
  return { best: null, games: {}, runs: 0 };
}

/** Saves a finished run and reports what it beat. */
export function saveRun(results, score, rank, timeSec) {
  const before = loadRecords();
  const isBest = score > 0 && (!before.best || score > before.best.score || (score === before.best.score && timeSec < before.best.timeSec));
  const games = { ...before.games };
  for (const r of results) {
    const net = r.earned - r.timePenalty;
    if (!r.skipped && (games[r.gameId] === undefined || net > games[r.gameId])) games[r.gameId] = net;
  }
  const next = { best: isBest ? { score, rank, timeSec } : before.best, games, runs: before.runs + 1 };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage is blocked: the run still counts on screen.
  }
  return { before, isBest };
}
