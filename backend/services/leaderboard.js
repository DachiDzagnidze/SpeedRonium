// The scores live in the Neon database, because a web host throws the server's own files away.
const pool = require('../db/pool.cjs');

const CREATE = `
  CREATE TABLE IF NOT EXISTS leaderboard (
    id             uuid PRIMARY KEY,
    player_name    text NOT NULL,
    region         text NOT NULL,
    total_score    integer NOT NULL,
    total_time_sec integer NOT NULL,
    total_rank     text NOT NULL,
    games          jsonb NOT NULL DEFAULT '{}',
    created_at     timestamptz NOT NULL DEFAULT now()
  )`;

let table = null;

/** Makes the table the first time it is needed. A failure is forgotten, so the next request tries again. */
function ready() {
  table ??= pool.query(CREATE).catch((err) => {
    table = null;
    throw err;
  });
  return table;
}

const toEntry = (row) => ({
  id: row.id,
  playerName: row.player_name,
  region: row.region,
  totalScore: row.total_score,
  totalTimeSec: row.total_time_sec,
  totalRank: row.total_rank,
  games: row.games,
  createdAt: row.created_at.toISOString(),
});

/** Every score, unsorted. */
async function readLeaderboard() {
  await ready();
  const { rows } = await pool.query('SELECT * FROM leaderboard');
  return rows.map(toEntry);
}

async function addToLeaderboard(entry) {
  await ready();
  await pool.query(
    `INSERT INTO leaderboard (id, player_name, region, total_score, total_time_sec, total_rank, games, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [entry.id, entry.playerName, entry.region, entry.totalScore, entry.totalTimeSec, entry.totalRank, JSON.stringify(entry.games), entry.createdAt],
  );
}

module.exports = { readLeaderboard, addToLeaderboard };
