// The leaderboard: one row per player, with the best run they ever saved.
const crypto = require('node:crypto');
const { query } = require('../db/database.cjs');

const SHOWN = 100; // rows on the board

const toEntry = (row) => ({
  id: row.id,
  playerName: row.player_name,
  region: row.region,
  totalScore: row.total_score,
  totalTimeSec: row.total_time_sec,
  totalRank: row.total_rank,
  createdAt: row.created_at.toISOString(),
});

/** The best runs of the world, or of one region. More points win, then less time, then who was first. */
async function readLeaderboard(region = null) {
  const rows = await query(
    `SELECT * FROM leaderboard WHERE $1::text IS NULL OR region = $1
     ORDER BY total_score DESC, total_time_sec, created_at LIMIT ${SHOWN}`,
    [region],
  );
  return rows.map(toEntry);
}

/** A player's row and their place in the world, or null before their first saved run. */
async function bestOf(playerId) {
  const [row] = await query(
    `SELECT me.*, (
       SELECT count(*) + 1 FROM leaderboard other
       WHERE (other.total_score, -other.total_time_sec, me.created_at) > (me.total_score, -me.total_time_sec, other.created_at)
     )::int AS place
     FROM leaderboard me WHERE me.player_id = $1`,
    [playerId],
  );
  return row ? { score: row.total_score, timeSec: row.total_time_sec, rank: row.total_rank, place: row.place } : null;
}

/** Writes a run down if it beats what this player has. Saving the same run twice changes nothing. */
async function saveScore(player, { score, timeSec, rank, games }) {
  await query(
    `INSERT INTO leaderboard AS old (id, player_id, player_name, region, total_score, total_time_sec, total_rank, games)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (player_id) DO UPDATE SET
       region = excluded.region, total_score = excluded.total_score, total_time_sec = excluded.total_time_sec,
       total_rank = excluded.total_rank, games = excluded.games, created_at = now()
     WHERE (excluded.total_score, -excluded.total_time_sec) > (old.total_score, -old.total_time_sec)`,
    [crypto.randomUUID(), player.id, player.name, player.region, score, timeSec, rank, JSON.stringify(games)],
  );
}

/** Gives a player the best score that was saved under their name before there were accounts. The worse ones go, so the name stands there once. */
async function claimOldScores(player, sameName) {
  const rows = await query('SELECT id, player_name FROM leaderboard WHERE player_id IS NULL ORDER BY total_score DESC, total_time_sec, created_at');
  const [best, ...worse] = rows.filter((row) => sameName(row.player_name)).map((row) => row.id);
  if (!best) return;
  await query('DELETE FROM leaderboard WHERE id = ANY($1::uuid[])', [worse]);
  await query('UPDATE leaderboard SET player_id = $1, player_name = $2 WHERE id = $3', [player.id, player.name, best]);
}

module.exports = { readLeaderboard, bestOf, saveScore, claimOldScores };
