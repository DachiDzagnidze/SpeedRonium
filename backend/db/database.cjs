// Every question to the Neon database goes through here. A web host throws the server's own files away, so nothing is kept in files.
const pool = require('./pool.cjs');

// One nickname and one e-mail address belong to one player, and one player has one row on the leaderboard.
// Rows without a player_id are from before there were accounts.
const TABLES = `
  CREATE TABLE IF NOT EXISTS leaderboard (
    id             uuid PRIMARY KEY,
    player_name    text NOT NULL,
    region         text NOT NULL,
    total_score    integer NOT NULL,
    total_time_sec integer NOT NULL,
    total_rank     text NOT NULL,
    games          jsonb NOT NULL DEFAULT '{}',
    created_at     timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS players (
    id            uuid PRIMARY KEY,
    name          text NOT NULL,
    name_key      text NOT NULL UNIQUE,
    email         text NOT NULL,
    email_key     text NOT NULL UNIQUE,
    password_hash text NOT NULL,
    region        text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS player_sessions (
    token_hash text PRIMARY KEY,
    player_id  uuid NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS runs (
    id         uuid PRIMARY KEY,
    data       jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  ALTER TABLE leaderboard ADD COLUMN IF NOT EXISTS player_id uuid UNIQUE REFERENCES players (id) ON DELETE CASCADE;
  ALTER TABLE players ADD COLUMN IF NOT EXISTS countries text[] NOT NULL DEFAULT '{}';
`;

let tables = null;

/** Makes the tables the first time they are needed. A failure is forgotten, so the next request tries again. */
function ready() {
  tables ??= pool.query(TABLES).catch((err) => {
    tables = null;
    throw err;
  });
  return tables;
}

/** Runs one statement and gives its rows. */
async function query(sql, params = []) {
  await ready();
  return (await pool.query(sql, params)).rows;
}

module.exports = { query };
