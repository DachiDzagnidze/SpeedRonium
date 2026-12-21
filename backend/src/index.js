// ============================================================================
//  Chrono Trivia backend, Cloudflare Workers version (Express + D1)
//
//  The big idea: the SERVER owns the run. It remembers the answers, counts the
//  attempts, runs the clock and calculates every score. The browser only
//  displays what the server tells it. Nothing the browser sends about score,
//  time or attempts is trusted.
// ============================================================================
import { env } from 'cloudflare:workers';
import { httpServerHandler } from 'cloudflare:node';
import express from 'express';
import { Chess } from 'chess.js';
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';

import wordleWords from '../data/wordle_words.json';
import commonTargets from '../data/common_targets.json';
import eralyEvents from '../data/eraly_events.json';
import wikiCases from '../data/wikitrivia_cases.json';
import chessPuzzles from '../data/chess_puzzles.json';
import countries from '../data/countries.json';

const app = express();
app.use(express.json({ limit: '10kb' }));
app.use((req, _res, next) => {
  req.body ??= {}; // requests without a body would otherwise crash
  next();
});

// ---------------------------------------------------------------------------
// 1. Static data (loaded once when the Worker starts)
// ---------------------------------------------------------------------------
const wordleSet = new Set(wordleWords);
const WORDLE_TARGETS = commonTargets.filter((w) => wordleSet.has(w));

const eventById = new Map(eralyEvents.map((e) => [e.id, e]));
const puzzleById = new Map(chessPuzzles.map((p) => [p.id, p]));
const wikiById = new Map(wikiCases.map((c) => [c.id, c]));
const countryById = new Map(countries.map((c) => [c.id, c]));

// ---------------------------------------------------------------------------
// 2. Scoring rules (same numbers your teammates chose in scoring.js)
// ---------------------------------------------------------------------------
const BASE_SCORE = 500;
const TIME_RATE = { eraly: 3, wordle: 1, chess: 2, wikitrivia: 1, globle: 1 }; // points lost per second
const GAME_IDS = ['eraly', 'wordle', 'chess', 'wikitrivia', 'globle'];
const WORDLE_MAX_ATTEMPTS = 6;
const WORDLE_PENALTY = 15;
const CHESS_MAX_ATTEMPTS = 5;
const CHESS_PENALTY = 20;
const WIKI_MAX_LIVES = 4;
const WIKI_PENALTY = 25;
const GLOBLE_PENALTY = 3;
const REGIONS = ['Georgia', 'Europe', 'North America', 'Asia', 'South America', 'Africa', 'Oceania'];
const RUN_MAX_AGE_MS = 24 * 60 * 60 * 1000; // old unfinished runs are deleted after 24h

const RANK_VALUE = { 'S+': 7, S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 };

function computeGameRank(score, skipped) {
  if (skipped) return 'F';
  if (score >= 95) return 'S+';
  if (score >= 85) return 'S';
  if (score >= 70) return 'A';
  if (score >= 55) return 'B';
  if (score >= 40) return 'C';
  if (score >= 20) return 'D';
  return 'F';
}

function computeTotalRank(score) {
  if (score >= 950) return 'S+';
  if (score >= 850) return 'S';
  if (score >= 700) return 'A';
  if (score >= 550) return 'B';
  if (score >= 400) return 'C';
  if (score > 100) return 'D';
  return 'F';
}

// ---------------------------------------------------------------------------
// 3. Small helpers
// ---------------------------------------------------------------------------
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function getBearing(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
  const brng = (toDeg(Math.atan2(y, x)) + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(brng / 45) % 8];
}


// ---------------------------------------------------------------------------
// Nickname rules. The leaderboard is public, so the SERVER checks every name.
// ---------------------------------------------------------------------------
const profanityMatcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });

// Add words from other languages here (for example Georgian). Lowercase, no spaces.
// A name is rejected if it CONTAINS any of these.
const EXTRA_BLOCKED_WORDS = [];

function validateNickname(raw) {
  const name = String(raw ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
  const length = [...name].length; // counts real characters, not bytes
  if (length < 2 || length > 24) throw httpError(400, 'Nickname must be 2 to 24 characters');
  // letters (any language), numbers, spaces and _ . - '
  if (!/^[\p{L}\p{N}][\p{L}\p{N} _.'-]*$/u.test(name)) {
    throw httpError(400, "Nickname can only use letters, numbers, spaces and _ . - '");
  }
  if (/https?|www\.|\.(com|net|org|io|ge|ru|me)\b/i.test(name)) {
    throw httpError(400, 'Nicknames cannot contain links');
  }
  const squashed = name.toLowerCase().replace(/[\s_.'-]/g, '');
  // also check with spaces and punctuation removed, so 'f u c k' and 'f_u_c_k' are caught
  if (profanityMatcher.hasMatch(name) || profanityMatcher.hasMatch(squashed) || EXTRA_BLOCKED_WORDS.some((w) => squashed.includes(w))) {
    throw httpError(400, "That nickname isn't allowed");
  }
  return name;
}

// ---------------------------------------------------------------------------
// 4. Run storage (D1). A run = one full playthrough of the 5 games.
//    The whole state of the run is stored as JSON in one row.
// ---------------------------------------------------------------------------
async function loadRun(runId) {
  if (typeof runId !== 'string' || runId.length > 64) throw httpError(400, 'Invalid runId');
  const row = await env.DB.prepare('SELECT id, state, version, submitted FROM runs WHERE id = ?')
    .bind(runId)
    .first();
  if (!row) throw httpError(404, 'Run not found');
  return { id: row.id, version: row.version, submitted: row.submitted, state: JSON.parse(row.state) };
}

// "version" stops two requests from editing the same run at the same moment
// (someone firing 50 guesses in parallel to dodge the attempt limit).
// The save only works if nobody changed the run since we loaded it.
async function saveRun(run) {
  const res = await env.DB.prepare(
    'UPDATE runs SET state = ?, version = version + 1 WHERE id = ? AND version = ?'
  )
    .bind(JSON.stringify(run.state), run.id, run.version)
    .run();
  if (res.meta.changes !== 1) throw httpError(409, 'Run changed by another request, try again');
}

// The game that is allowed to receive guesses right now.
function activeGame(state, gameId) {
  if (state.order[state.idx] !== gameId) throw httpError(409, 'This game is not active');
  const g = state.games[gameId];
  if (g.endedAt) throw httpError(409, 'This game is already finished');
  return g;
}

// Closes a game: stops its clock and fixes its score and time penalty.
function finishGame(state, gameId, earned, now, skipped = false) {
  const g = state.games[gameId];
  const timeSec = Math.max(0, Math.floor((now - g.startedAt) / 1000));
  g.endedAt = now;
  g.skipped = skipped;
  g.earned = skipped ? 0 : earned;
  g.timeSec = timeSec;
  g.timePenalty = skipped ? 0 : timeSec * TIME_RATE[gameId]; // skipping costs no time penalty (same as before)
  return { score: g.earned, timeSec, timePenalty: g.timePenalty };
}

// Moves on to the next game and starts its clock.
function advance(state, now) {
  state.idx += 1;
  const nextId = state.order[state.idx];
  if (nextId) state.games[nextId].startedAt = now;
}

// ---------------------------------------------------------------------------
// 5. Routes
// ---------------------------------------------------------------------------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, wordCount: wordleWords.length, countryCount: countries.length });
});

app.get('/api/countries', (_req, res) => {
  res.json(countries);
});

// --- Start a new run -------------------------------------------------------
app.get('/api/run/new', async (_req, res) => {
  const now = Date.now();
  const runId = crypto.randomUUID();
  const order = shuffle(GAME_IDS);

  const eralyEvent = pickRandom(eralyEvents);
  const wordleTarget = pickRandom(WORDLE_TARGETS);
  const chessPuzzle = pickRandom(chessPuzzles);
  const globleTarget = pickRandom(countries);
  const wikiPicked = shuffle(wikiCases).slice(0, 5);
  const [wikiAnchor, ...wikiQueue] = wikiPicked;

  const games = {
    eraly: {},
    wordle: { guesses: [] },
    chess: { wrong: 0 },
    wikitrivia: { cursor: 1, timeline: [wikiAnchor.id], wrong: 0 },
    globle: { guessed: [], wrong: 0 },
  };
  for (const id of GAME_IDS) {
    Object.assign(games[id], { startedAt: null, endedAt: null, skipped: false, earned: null, timeSec: null, timePenalty: null });
  }
  games[order[0]].startedAt = now; // clock of the first game starts now

  const state = {
    order,
    idx: 0,
    // Only IDs and the secret word are stored. Full objects are looked up from the JSON files.
    targets: {
      eraly: eralyEvent.id,
      wordle: wordleTarget,
      chess: chessPuzzle.id,
      globle: globleTarget.id,
      wikitrivia: wikiPicked.map((c) => c.id), // [anchor, ...queue] in play order
    },
    games,
  };

  // Housekeeping: delete runs older than 24h, then save the new one.
  await env.DB.batch([
    env.DB.prepare('DELETE FROM runs WHERE created_at < ?').bind(now - RUN_MAX_AGE_MS),
    env.DB.prepare('INSERT INTO runs (id, created_at, version, submitted, state) VALUES (?, ?, 0, 0, ?)').bind(
      runId,
      now,
      JSON.stringify(state)
    ),
  ]);

  // Same response shape as the old server, so the frontend keeps working.
  res.json({
    runId,
    gameOrder: order,
    eraly: {
      id: eralyEvent.id,
      title: eralyEvent.title,
      description: eralyEvent.description,
      era: eralyEvent.era,
      hint: eralyEvent.hint,
    },
    wordle: { length: 5, maxAttempts: WORDLE_MAX_ATTEMPTS, dictionarySize: wordleWords.length },
    chess: {
      id: chessPuzzle.id,
      title: chessPuzzle.title,
      theme: chessPuzzle.theme,
      rating: chessPuzzle.rating,
      fen: chessPuzzle.fen,
      maxAttempts: CHESS_MAX_ATTEMPTS,
    },
    wikitrivia: {
      anchor: wikiAnchor,
      queue: wikiQueue.map(({ id, title, category, summary }) => ({ id, title, category, summary })),
      maxAttempts: WIKI_MAX_LIVES,
    },
    globle: { totalCountries: countries.length },
  });
});

// --- Move on / skip --------------------------------------------------------
// Called when the player clicks "Continue" after a finished game.
app.post('/api/run/next', async (req, res) => {
  const run = await loadRun(req.body.runId);
  const { state } = run;
  const current = state.games[state.order[state.idx]];
  if (!current || !current.endedAt) throw httpError(409, 'Finish or skip the current game first');
  advance(state, Date.now());
  await saveRun(run);
  res.json({ ok: true, done: state.idx >= state.order.length });
});

app.post('/api/run/skip', async (req, res) => {
  const run = await loadRun(req.body.runId);
  const { state } = run;
  const gameId = state.order[state.idx];
  if (!gameId || state.games[gameId].endedAt) throw httpError(409, 'Nothing to skip');
  const now = Date.now();
  finishGame(state, gameId, 0, now, true);
  advance(state, now);
  await saveRun(run);
  res.json({ ok: true, done: state.idx >= state.order.length });
});

// --- Eraly: ONE guess per run ---------------------------------------------
app.post('/api/eraly/guess', async (req, res) => {
  const run = await loadRun(req.body.runId);
  const { state } = run;
  activeGame(state, 'eraly');

  const guessedYear = Math.round(Number(req.body.year));
  if (!Number.isFinite(guessedYear)) throw httpError(400, 'Invalid year');

  const actualYear = eventById.get(state.targets.eraly).year;
  const diff = Math.abs(actualYear - guessedYear);
  const score = diff === 0 ? 100 : Math.max(10, Math.round(100 - (diff / 450) * 90));

  const done = finishGame(state, 'eraly', score, Date.now());
  await saveRun(run);
  res.json({ guessedYear, actualYear, diff, score, ...done });
});

// --- Wordle ----------------------------------------------------------------
app.post('/api/wordle/guess', async (req, res) => {
  const run = await loadRun(req.body.runId);
  const { state } = run;
  const g = activeGame(state, 'wordle');

  const word = String(req.body.guess || '').trim().toUpperCase();
  if (!/^[A-Z]{5}$/.test(word)) throw httpError(400, 'Enter a 5-letter word');
  if (!wordleSet.has(word)) throw httpError(400, 'Not in word dictionary');

  const target = state.targets.wordle;
  const result = Array(5).fill('absent');
  const used = Array(5).fill(false);
  for (let i = 0; i < 5; i++) {
    if (word[i] === target[i]) {
      result[i] = 'correct';
      used[i] = true;
    }
  }
  for (let i = 0; i < 5; i++) {
    if (result[i] === 'correct') continue;
    const idx = target.split('').findIndex((ch, j) => !used[j] && ch === word[i]);
    if (idx !== -1) {
      result[i] = 'present';
      used[idx] = true;
    }
  }

  g.guesses.push(word); // the SERVER counts the attempts
  const attempts = g.guesses.length;
  const won = word === target;

  let done = null;
  if (won) {
    done = finishGame(state, 'wordle', Math.max(0, 100 - (attempts - 1) * WORDLE_PENALTY), Date.now());
  } else if (attempts >= WORDLE_MAX_ATTEMPTS) {
    done = finishGame(state, 'wordle', 0, Date.now());
  }

  await saveRun(run);
  res.json({
    guess: word,
    result,
    won,
    finished: !!done,
    target: done ? target : undefined, // the answer is only revealed once the game is over
    ...(done || {}),
  });
});

// --- Chess -----------------------------------------------------------------
app.post('/api/chess/guess', async (req, res) => {
  const run = await loadRun(req.body.runId);
  const { state } = run;
  const g = activeGame(state, 'chess');
  const puzzle = puzzleById.get(state.targets.chess);

  const from = String(req.body.from || '').toLowerCase();
  const to = String(req.body.to || '').toLowerCase();
  const promotion = String(req.body.promotion || 'q').toLowerCase();

  // Play the move on a real chess board: illegal moves are rejected and do not cost an attempt.
  const board = new Chess(puzzle.fen);
  let move;
  try {
    move = board.move({ from, to, promotion });
  } catch {
    throw httpError(400, 'Illegal move');
  }

  const expected = String(puzzle.solution[0]).toLowerCase();
  const played = `${move.from}${move.to}${move.promotion || ''}`;
  const correct = board.isCheckmate() || played === expected || played.slice(0, 4) === expected.slice(0, 4);

  let done = null;
  if (correct) {
    done = finishGame(state, 'chess', Math.max(0, 100 - g.wrong * CHESS_PENALTY), Date.now());
  } else {
    g.wrong += 1;
    if (g.wrong >= CHESS_MAX_ATTEMPTS) done = finishGame(state, 'chess', 0, Date.now());
  }

  await saveRun(run);
  res.json({
    correct,
    finished: !!done,
    solution: done ? puzzle.solution[0] : undefined,
    ...(done || {}),
  });
});

// --- WikiTrivia ------------------------------------------------------------
app.post('/api/wikitrivia/place', async (req, res) => {
  const run = await loadRun(req.body.runId);
  const { state } = run;
  const g = activeGame(state, 'wikitrivia');
  const ids = state.targets.wikitrivia;

  const positionIndex = Number(req.body.positionIndex);
  if (!Number.isInteger(positionIndex) || positionIndex < 0 || positionIndex > g.timeline.length) {
    throw httpError(400, 'Invalid position');
  }

  // The server decides which card is being placed and what the timeline looks like.
  const card = wikiById.get(ids[g.cursor]);
  const timeline = g.timeline.map((id) => wikiById.get(id)); // always kept sorted by year
  const prev = positionIndex > 0 ? timeline[positionIndex - 1] : null;
  const next = positionIndex < timeline.length ? timeline[positionIndex] : null;
  const correct = (!prev || card.year >= prev.year) && (!next || card.year <= next.year);

  // Card joins the timeline in its TRUE place (same as the old frontend did).
  const updated = [...timeline, card].sort((a, b) => a.year - b.year);
  g.timeline = updated.map((c) => c.id);
  g.cursor += 1;
  if (!correct) g.wrong += 1;

  let done = null;
  if (g.wrong >= WIKI_MAX_LIVES) {
    done = finishGame(state, 'wikitrivia', 0, Date.now());
  } else if (g.cursor >= ids.length) {
    done = finishGame(state, 'wikitrivia', Math.max(0, 100 - g.wrong * WIKI_PENALTY), Date.now());
  }

  await saveRun(run);
  res.json({ correct, card, finished: !!done, ...(done || {}) });
});

// --- Globle ----------------------------------------------------------------
app.post('/api/globle/guess', async (req, res) => {
  const run = await loadRun(req.body.runId);
  const { state } = run;
  const g = activeGame(state, 'globle');

  const guessed = countryById.get(String(req.body.countryId));
  if (!guessed) throw httpError(404, 'Country not found');
  if (g.guessed.includes(guessed.id)) throw httpError(400, 'Already guessed');

  const target = countryById.get(state.targets.globle);
  const won = guessed.id === target.id;
  g.guessed.push(guessed.id);
  if (!won) g.wrong += 1;

  const distanceKm = won ? 0 : haversineKm(guessed.lat, guessed.lng, target.lat, target.lng);
  const bearing = won ? null : getBearing(guessed.lat, guessed.lng, target.lat, target.lng);
  const closeness = won ? 1 : Math.max(0.05, Number((1 - Math.min(distanceKm, 16000) / 16000).toFixed(3)));

  const done = won ? finishGame(state, 'globle', Math.max(0, 100 - g.wrong * GLOBLE_PENALTY), Date.now()) : null;

  await saveRun(run);
  res.json({ country: guessed, won, distanceKm, bearing, closeness, finished: !!done, ...(done || {}) });
});

// --- Leaderboard -----------------------------------------------------------
function rowToEntry(r) {
  return {
    id: r.id,
    playerName: r.player_name,
    region: r.region,
    totalScore: r.total_score,
    totalTimeSec: r.total_time_sec,
    totalRank: r.total_rank,
    games: JSON.parse(r.games),
    createdAt: r.created_at,
  };
}

app.get('/api/leaderboard', async (req, res) => {
  const { scope = 'global', region = 'Georgia' } = req.query;
  const regional = scope === 'regional' && region;
  const sql =
    'SELECT * FROM leaderboard ' +
    (regional ? 'WHERE lower(region) = lower(?) ' : '') +
    'ORDER BY rank_value DESC, total_time_sec ASC, total_score DESC LIMIT 100';
  const stmt = env.DB.prepare(sql);
  const { results } = await (regional ? stmt.bind(String(region)) : stmt).all();
  res.json(results.map(rowToEntry));
});

app.post('/api/leaderboard', async (req, res) => {
  const run = await loadRun(req.body.runId);
  const { state } = run;

  const name = validateNickname(req.body.playerName); // rejected names do NOT use up the run
  const region = REGIONS.includes(req.body.region) ? req.body.region : 'Georgia';

  if (run.submitted) throw httpError(409, 'This run was already submitted');
  if (!GAME_IDS.every((id) => state.games[id].endedAt)) throw httpError(409, 'Finish all 5 games first');

  // Everything below is calculated from what the SERVER recorded.
  const earned = GAME_IDS.reduce((s, id) => s + state.games[id].earned, 0);
  const penalty = GAME_IDS.reduce((s, id) => s + state.games[id].timePenalty, 0);
  const totalScore = Math.max(0, Math.min(1000, BASE_SCORE + earned - penalty));
  const totalTimeSec = Math.max(1, GAME_IDS.reduce((s, id) => s + state.games[id].timeSec, 0));
  const totalRank = computeTotalRank(totalScore);
  const rankValue = RANK_VALUE[totalRank];
  const games = {};
  for (const id of GAME_IDS) games[id] = computeGameRank(state.games[id].earned, state.games[id].skipped);

  // Lock the run first, so the same run can never be submitted twice.
  const lock = await env.DB.prepare('UPDATE runs SET submitted = 1 WHERE id = ? AND submitted = 0').bind(run.id).run();
  if (lock.meta.changes !== 1) throw httpError(409, 'This run was already submitted');

  const entry = {
    id: crypto.randomUUID(),
    playerName: name,
    region,
    totalScore,
    totalTimeSec,
    totalRank,
    games,
    createdAt: new Date().toISOString(),
  };

  try {
    await env.DB.prepare(
      'INSERT INTO leaderboard (id, player_name, region, total_score, total_time_sec, total_rank, rank_value, games, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(entry.id, name, region, totalScore, totalTimeSec, totalRank, rankValue, JSON.stringify(games), entry.createdAt)
      .run();
  } catch (err) {
    await env.DB.prepare('UPDATE runs SET submitted = 0 WHERE id = ?').bind(run.id).run(); // let them retry
    throw err;
  }

  // Position = 1 + number of entries that rank above this one.
  const ahead = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM leaderboard
     WHERE rank_value > ?1
        OR (rank_value = ?1 AND total_time_sec < ?2)
        OR (rank_value = ?1 AND total_time_sec = ?2 AND total_score > ?3)`
  )
    .bind(rankValue, totalTimeSec, totalScore)
    .first();

  res.status(201).json({ entry, position: ahead.n + 1 });
});

// ---------------------------------------------------------------------------
// 6. Errors + Cloudflare entry point
// ---------------------------------------------------------------------------
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Server error' : err.message });
});

app.listen(3000);
export default httpServerHandler({ port: 3000 });