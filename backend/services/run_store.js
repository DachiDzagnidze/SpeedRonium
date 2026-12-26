// Keeps the runs that are being played in a file, so restarting the server does not end them.
const fs = require('node:fs');
const path = require('node:path');

const STORE_PATH = path.join(__dirname, '..', 'data', 'active_runs.json');
const KEEP = 60; // newest runs that are written down
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

const isFresh = (run) => Date.now() - run.createdAt < MAX_AGE_MS;
const byId = (list) => new Map(list.map((item) => [item.id, item]));

/** The runs a previous server left behind, as a Map from run id to run. */
function loadRuns() {
  try {
    const saved = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
    return new Map(
      saved
        .filter(([, run]) => isFresh(run))
        .map(([id, run]) => [id, { ...run, eralyEvents: byId(run.eralyEvents), wikiCards: byId(run.wikiCards) }]),
    );
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn('Could not read the saved runs, starting without them:', err.message);
    return new Map();
  }
}

/** Writes the newest runs down. A failure only costs the safety net, never the game. */
function saveRuns(runs) {
  const newest = [...runs]
    .filter(([, run]) => isFresh(run))
    .sort(([, a], [, b]) => b.createdAt - a.createdAt)
    .slice(0, KEEP)
    .map(([id, run]) => [id, { ...run, eralyEvents: [...run.eralyEvents.values()], wikiCards: [...run.wikiCards.values()] }]);
  try {
    // Written next to the old file and then swapped in, so a crash cannot leave half a file.
    const draft = STORE_PATH.replace('.json', '.tmp.json');
    fs.writeFileSync(draft, JSON.stringify(newest));
    fs.renameSync(draft, STORE_PATH);
  } catch (err) {
    console.warn('Could not save the runs:', err.message);
  }
}

module.exports = { loadRuns, saveRuns };
