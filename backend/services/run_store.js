// The runs that are being played. They are in memory and in the database, so an update of the site does not end them.
const { query } = require('../db/database.cjs');

const MOST = 2000; // the newest ones are kept
const LASTS = "interval '12 hours'";
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

const runs = new Map(); // id -> the run, or the promise of one that is on its way from the database
const writing = new Map(); // id -> the write under way
const again = new Set(); // runs that changed during their write
let added = 0;

const byId = (list) => new Map(list.map((item) => [item.id, item]));
const pack = (run) => JSON.stringify({ ...run, eralyEvents: [...run.eralyEvents.values()], wikiCards: [...run.wikiCards.values()] });
const unpack = (data) => ({ ...data, eralyEvents: byId(data.eralyEvents), wikiCards: byId(data.wikiCards) });

function keep(id, run) {
  runs.set(id, run);
  // The oldest come first. They are still in the database.
  for (const old of runs.keys()) {
    if (runs.size <= MOST) break;
    runs.delete(old);
  }
}

/** The run with this id, or null. One that a server before this one started comes from the database. */
async function findRun(id) {
  if (typeof id !== 'string' || !UUID.test(id)) return null;
  if (runs.has(id)) return runs.get(id);
  const coming = query(`SELECT data FROM runs WHERE id = $1 AND updated_at > now() - ${LASTS}`, [id]).then(([row]) => (row ? unpack(row.data) : null));
  keep(id, coming);
  try {
    const run = await coming;
    if (run) runs.set(id, run);
    else runs.delete(id);
    return run;
  } catch (err) {
    runs.delete(id);
    throw err;
  }
}

async function write(run) {
  do {
    again.delete(run.id);
    await query('INSERT INTO runs (id, data) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET data = excluded.data, updated_at = now()', [run.id, pack(run)]);
  } while (again.has(run.id));
}

/** Writes a run down after something happened in it. Nobody waits for that, and a failure only costs the safety net. */
function saveRun(run) {
  if (writing.has(run.id)) {
    again.add(run.id);
    return;
  }
  writing.set(run.id, write(run)
    .catch((err) => console.warn('Could not save a run:', err.message))
    .finally(() => writing.delete(run.id)));
}

function addRun(run) {
  keep(run.id, run);
  saveRun(run);
  // Now and then the ones that nobody plays any more are thrown away.
  if (added++ % 50 === 0) {
    query(`DELETE FROM runs WHERE updated_at < now() - ${LASTS} OR id IN (SELECT id FROM runs ORDER BY updated_at DESC OFFSET ${MOST})`)
      .catch((err) => console.warn('Could not clear old runs:', err.message));
  }
}

/** Waits until everything is written down, but not for ever. */
const allSaved = () => Promise.race([Promise.all(writing.values()), new Promise((resolve) => setTimeout(resolve, 5000))]);

module.exports = { findRun, addRun, saveRun, allSaved };
