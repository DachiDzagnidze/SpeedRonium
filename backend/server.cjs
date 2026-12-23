const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Chess } = require('chess.js');
const {
  ENGINE_FLAVOR,
  warmEngine,
  rateMove,
  summarizeReview,
  shutdownEngine,
} = require('./services/stockfish.js');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const DATA_DIR = path.join(__dirname, 'data');

const loadJson = (filename, fallback = null) => {
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) {
    if (fallback !== null) return fallback;
    throw new Error(`Required data file missing: ${filePath}`);
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    if (fallback !== null) {
      console.warn(`Failed to parse ${filename}, using fallback:`, err.message);
      return fallback;
    }
    throw err;
  }
};

let wordleWords = loadJson('wordle_words.json', []);
let wordleSet = new Set(wordleWords);
const { fetchWordleWords } = require('./data/wordle_words.js');
const { FALLBACK_CHESS_PUZZLES } = require('./data/chess_puzzles.js');
const { FALLBACK_COUNTRIES } = require('./data/countries.js');

// Curated recognizable 5-letter target words (all verified in wordleSet)
const COMMON_TARGETS = [
  'ABOUT', 'ABOVE', 'ACTOR', 'ACUTE', 'ADMIT', 'ADOPT', 'ADULT', 'AFTER', 'AGAIN', 'AGENT',
  'AGREE', 'AHEAD', 'ALARM', 'ALBUM', 'ALERT', 'ALIKE', 'ALIVE', 'ALLOW', 'ALONE', 'ALONG',
  'ALTER', 'AMONG', 'ANGER', 'ANGLE', 'ANGRY', 'APART', 'APPLE', 'APPLY', 'ARENA', 'ARGUE',
  'ARISE', 'ARRAY', 'ASIDE', 'ASSET', 'AUDIO', 'AUDIT', 'AVOID', 'AWARD', 'AWARE', 'BADLY',
  'BAKER', 'BASES', 'BASIC', 'BASIS', 'BEACH', 'BEGAN', 'BEGIN', 'BEGUN', 'BEING', 'BELOW',
  'BENCH', 'BILLY', 'BIRTH', 'BLACK', 'BLAME', 'BLIND', 'BLOCK', 'BLOOD', 'BOARD', 'BOOST',
  'BOOTH', 'BOUND', 'BRAIN', 'BRAND', 'BREAD', 'BREAK', 'BREED', 'BRIEF', 'BRING', 'BROAD',
  'BROKE', 'BROWN', 'BUILD', 'BUILT', 'BUYER', 'CABLE', 'CALIF', 'CARRY', 'CATCH', 'CAUSE',
  'CHAIN', 'CHAIR', 'CHART', 'CHASE', 'CHEAP', 'CHECK', 'CHEST', 'CHIEF', 'CHILD', 'CHINA',
  'CHOSE', 'CIVIL', 'CLAIM', 'CLASS', 'CLEAN', 'CLEAR', 'CLICK', 'CLOCK', 'CLOSE', 'COACH',
  'COAST', 'COULD', 'COUNT', 'COURT', 'COVER', 'CRAFT', 'CRASH', 'CREAM', 'CRIME', 'CROSS',
  'CROWD', 'CROWN', 'CURVE', 'CYCLE', 'DAILY', 'DANCE', 'DATED', 'DEALT', 'DEATH', 'DEBUT',
  'DELAY', 'DEPTH', 'DOING', 'DOUBT', 'DOZEN', 'DRAFT', 'DRAMA', 'DRAWN', 'DREAM', 'DRESS',
  'DRINK', 'DRIVE', 'DROVE', 'DYING', 'EAGER', 'EARLY', 'EARTH', 'EIGHT', 'ELITE', 'EMPTY',
  'ENEMY', 'ENJOY', 'ENTER', 'ENTRY', 'EQUAL', 'ERROR', 'EVENT', 'EVERY', 'EXACT', 'EXIST',
  'EXTRA', 'FAITH', 'FALSE', 'FAULT', 'FIBER', 'FIELD', 'FIFTH', 'FIFTY', 'FIGHT', 'FINAL',
  'FIRST', 'FIXED', 'FLASH', 'FLEET', 'FLOOR', 'FLUID', 'FOCUS', 'FORCE', 'FORTH', 'FORTY',
  'FORUM', 'FOUND', 'FRAME', 'FRANK', 'FRAUD', 'FRESH', 'FRONT', 'FRUIT', 'FULLY', 'FUNNY',
  'GIANT', 'GIVEN', 'GLASS', 'GLOBE', 'GOING', 'GRACE', 'GRADE', 'GRAND', 'GRANT', 'GRASS',
  'GREAT', 'GREEN', 'GROSS', 'GROUP', 'GROWN', 'GUARD', 'GUESS', 'GUEST', 'GUIDE', 'HAPPY',
  'HEART', 'HEAVY', 'HENCE', 'HORSE', 'HOTEL', 'HOUSE', 'HUMAN', 'IDEAL', 'IMAGE', 'INDEX',
  'INNER', 'INPUT', 'ISSUE', 'JOINT', 'JUDGE', 'KNOWN', 'LABEL', 'LARGE', 'LASER', 'LATER',
  'LAUGH', 'LAYER', 'LEARN', 'LEASE', 'LEAST', 'LEAVE', 'LEGAL', 'LEVEL', 'LIGHT', 'LIMIT',
  'LINKS', 'LIVES', 'LOCAL', 'LOGIC', 'LOOSE', 'LOWER', 'LUCKY', 'LUNCH', 'LYING', 'MAGIC',
  'MAJOR', 'MAKER', 'MARCH', 'MATCH', 'MAYBE', 'MAYOR', 'MEANT', 'MEDIA', 'METAL', 'MIGHT',
  'MINOR', 'MINUS', 'MIXED', 'MODEL', 'MONEY', 'MONTH', 'MORAL', 'MOTOR', 'MOUNT', 'MOUSE',
  'MOUTH', 'MOVIE', 'MUSIC', 'NEEDS', 'NEVER', 'NEWLY', 'NIGHT', 'NOISE', 'NORTH', 'NOTED',
  'NOVEL', 'NURSE', 'OCCUR', 'OCEAN', 'OFFER', 'OFTEN', 'ORDER', 'OTHER', 'OUGHT', 'PAINT',
  'PANEL', 'PAPER', 'PARTY', 'PEACE', 'PHASE', 'PHONE', 'PHOTO', 'PIECE', 'PILOT', 'PITCH',
  'PLACE', 'PLAIN', 'PLANE', 'PLANT', 'PLATE', 'POINT', 'POUND', 'POWER', 'PRESS', 'PRICE',
  'PRIDE', 'PRIME', 'PRINT', 'PRIOR', 'PRIZE', 'PROOF', 'PROUD', 'PROVE', 'QUEEN', 'QUICK',
  'QUIET', 'QUITE', 'RADIO', 'RAISE', 'RANGE', 'RAPID', 'RATIO', 'REACH', 'REACT', 'READY',
  'REFER', 'RIGHT', 'RIVAL', 'RIVER', 'ROBIN', 'ROBOT', 'ROUGH', 'ROUND', 'ROUTE', 'ROYAL',
  'RURAL', 'SCALE', 'SCENE', 'SCOPE', 'SCORE', 'SENSE', 'SERVE', 'SEVEN', 'SHALL', 'SHAPE',
  'SHARE', 'SHARP', 'SHEET', 'SHELF', 'SHELL', 'SHIFT', 'SHIRT', 'SHOCK', 'SHOOT', 'SHORT',
  'SHOWN', 'SIGHT', 'SINCE', 'SIXTH', 'SIXTY', 'SIZED', 'SKILL', 'SLEEP', 'SLIDE', 'SMALL',
  'SMART', 'SMILE', 'SMITH', 'SMOKE', 'SOLID', 'SOLVE', 'SORRY', 'SOUND', 'SOUTH', 'SPACE',
  'SPARE', 'SPEAK', 'SPEED', 'SPEND', 'SPENT', 'SPLIT', 'SPOKE', 'SPORT', 'STAFF', 'STAGE',
  'STAKE', 'STAND', 'START', 'STATE', 'STEAM', 'STEEL', 'STICK', 'STILL', 'STOCK', 'STONE',
  'STOOD', 'STORE', 'STORM', 'STORY', 'STRIP', 'STUCK', 'STUDY', 'STUFF', 'STYLE', 'SUGAR',
  'SUITE', 'SUPER', 'SWEET', 'TABLE', 'TAKEN', 'TASTE', 'TAXES', 'TEACH', 'TEETH', 'THANK',
  'THEFT', 'THEIR', 'THEME', 'THERE', 'THESE', 'THICK', 'THING', 'THINK', 'THIRD', 'THOSE',
  'THREE', 'THREW', 'THROW', 'TIGHT', 'TIMES', 'TIRED', 'TITLE', 'TODAY', 'TOPIC', 'TOTAL',
  'TOUCH', 'TOUGH', 'TOWER', 'TRACK', 'TRADE', 'TRAIN', 'TREAT', 'TREND', 'TRIAL', 'TRIED',
  'TRIES', 'TRUCK', 'TRULY', 'TRUST', 'TRUTH', 'TWICE', 'UNDER', 'UNDUE', 'UNION', 'UNITY',
  'UNTIL', 'UPPER', 'UPSET', 'URBAN', 'USAGE', 'USUAL', 'VALID', 'VALUE', 'VIDEO', 'VIRUS',
  'VISIT', 'VITAL', 'VOICE', 'WASTE', 'WATCH', 'WATER', 'WHEEL', 'WHERE', 'WHICH', 'WHILE',
  'WHITE', 'WHOLE', 'WHOSE', 'WOMAN', 'WORLD', 'WORRY', 'WORSE', 'WORST', 'WORTH', 'WOULD',
  'WOUND', 'WRITE', 'WRONG', 'WROTE', 'YIELD', 'YOUNG', 'YOUTH'
];

const filteredCommonTargets = COMMON_TARGETS.filter((w) => wordleSet.has(w));
if (wordleWords.length === 0) {
  wordleWords = [...COMMON_TARGETS];
  wordleSet = new Set(wordleWords);
}
let wordleTargets = filteredCommonTargets.length > 0 ? filteredCommonTargets : [...COMMON_TARGETS];

let eralyEvents = loadJson('eraly_events.json', []);
const { fetchWikiEralyEvents } = require('./data/eraly_events.js');
let wikiCases = loadJson('wikitrivia_cases.json', []);
const { fetchWikiTriviaCases } = require('./data/wikitrivia_cases.js');
const loadedChessPuzzles = loadJson('chess_puzzles.json', []);
const fallbackChessPuzzles =
  Array.isArray(loadedChessPuzzles) && loadedChessPuzzles.length > 0
    ? loadedChessPuzzles
    : FALLBACK_CHESS_PUZZLES;
const loadedCountries = loadJson('countries.json', []);
const countries =
  Array.isArray(loadedCountries) && loadedCountries.length > 0
    ? loadedCountries
    : FALLBACK_COUNTRIES;
const countryById = new Map(countries.map((c) => [c.id, c]));

const LICHESS_CSV_PATH = path.join(__dirname, 'lichess_db_puzzle.csv');
const LICHESS_CSV_SIZE = fs.existsSync(LICHESS_CSV_PATH)
  ? fs.statSync(LICHESS_CSV_PATH).size
  : 0;

function formatChessTheme(themesStr) {
  const raw = String(themesStr || '').trim().split(/\s+/).filter(Boolean);
  if (raw.length === 0) return 'Tactics';
  return raw
    .slice(0, 3)
    .map((t) =>
      t
        .replace(/([A-Z0-9])/g, ' $1')
        .replace(/^./, (c) => c.toUpperCase())
        .trim()
    )
    .join(' • ');
}

function pickRandomLichessPuzzle() {
  if (LICHESS_CSV_SIZE > 0) {
    const CHUNK_SIZE = 16384;
    const fd = fs.openSync(LICHESS_CSV_PATH, 'r');
    try {
      const buf = Buffer.allocUnsafe(CHUNK_SIZE);
      for (let attempt = 0; attempt < 8; attempt++) {
        const offset = Math.floor(Math.random() * Math.max(1, LICHESS_CSV_SIZE - CHUNK_SIZE));
        const bytesRead = fs.readSync(fd, buf, 0, CHUNK_SIZE, offset);
        const lines = buf.toString('utf8', 0, bytesRead).split(/\r?\n/).slice(1, -1);
        const valid = [];
        for (const line of lines) {
          if (!line) continue;
          const cols = line.split(',');
          if (cols.length < 8) continue;
          const [puzzleId, fen, movesStr, ratingStr, , , , themesStr] = cols;
          if (!puzzleId || puzzleId === 'PuzzleId') continue;
          if (!fen || fen.split(' ').length < 4) continue;
          const moves = (movesStr || '').trim().split(/\s+/);
          if (moves.length < 2) continue;
          const rating = Number(ratingStr);
          if (!Number.isFinite(rating)) continue;
          valid.push({ puzzleId, fen, moves, rating, themesStr });
        }
        if (valid.length > 0) {
          const picked = valid[Math.floor(Math.random() * valid.length)];
          const setupMove = picked.moves[0];
          const solution = [];
          const opponentReplies = [];
          for (let i = 1; i < picked.moves.length; i += 2) {
            solution.push(picked.moves[i]);
            if (i + 1 < picked.moves.length) opponentReplies.push(picked.moves[i + 1]);
          }
          const isMate = String(picked.themesStr || '').toLowerCase().includes('mate');
          return {
            id: picked.puzzleId,
            title: `Lichess #${picked.puzzleId}`,
            theme: formatChessTheme(picked.themesStr),
            rating: picked.rating,
            fen: picked.fen,
            setupMove,
            solution,
            opponentReplies,
            isMate,
          };
        }
      }
    } finally {
      fs.closeSync(fd);
    }
  }

  if (fallbackChessPuzzles.length === 0) return null;
  const fb = pickRandom(fallbackChessPuzzles);
  return {
    ...fb,
    setupMove: fb.setupMove ?? null,
    opponentReplies: Array.isArray(fb.opponentReplies) ? fb.opponentReplies : [],
    isMate: fb.isMate ?? true,
  };
}

const LEADERBOARD_PATH = path.join(DATA_DIR, 'leaderboard.json');

const SEED_LEADERBOARD = [
  {
    id: 'seed-1',
    playerName: 'გიგა',
    region: 'Georgia',
    totalScore: 982,
    totalTimeSec: 130,
    totalRank: 'S+',
    games: { eraly: 'S+', wordle: 'S+', globle: 'S', chess: 'S+', wikitrivia: 'S+' },
    createdAt: '2026-12-16T10:00:00Z'
  },
  {
    id: 'seed-2',
    playerName: 'ნიკა',
    region: 'Georgia',
    totalScore: 974,
    totalTimeSec: 141,
    totalRank: 'S+',
    games: { eraly: 'S+', wordle: 'S', globle: 'S+', chess: 'S+', wikitrivia: 'S' },
    createdAt: '2026-12-16T10:15:00Z'
  },
  {
    id: 'seed-3',
    playerName: 'Elena_V',
    region: 'Europe',
    totalScore: 918,
    totalTimeSec: 165,
    totalRank: 'S',
    games: { eraly: 'S', wordle: 'S+', globle: 'A', chess: 'S', wikitrivia: 'S' },
    createdAt: '2026-12-16T11:00:00Z'
  },
  {
    id: 'seed-4',
    playerName: 'Marcus_K',
    region: 'North America',
    totalScore: 865,
    totalTimeSec: 188,
    totalRank: 'S',
    games: { eraly: 'A', wordle: 'S', globle: 'S', chess: 'A', wikitrivia: 'S' },
    createdAt: '2026-12-16T11:30:00Z'
  },
  {
    id: 'seed-5',
    playerName: 'Sora_T',
    region: 'Asia',
    totalScore: 795,
    totalTimeSec: 212,
    totalRank: 'A',
    games: { eraly: 'A', wordle: 'B', globle: 'S', chess: 'S+', wikitrivia: 'C' },
    createdAt: '2026-12-16T12:00:00Z'
  },
  {
    id: 'seed-6',
    playerName: 'ლუკა',
    region: 'Georgia',
    totalScore: 740,
    totalTimeSec: 245,
    totalRank: 'A',
    games: { eraly: 'B', wordle: 'A', globle: 'A', chess: 'B', wikitrivia: 'A' },
    createdAt: '2026-12-16T12:20:00Z'
  }
];

function readLeaderboard() {
  if (!fs.existsSync(LEADERBOARD_PATH)) {
    fs.writeFileSync(LEADERBOARD_PATH, JSON.stringify(SEED_LEADERBOARD, null, 2));
    return SEED_LEADERBOARD;
  }
  try {
    return JSON.parse(fs.readFileSync(LEADERBOARD_PATH, 'utf8'));
  } catch {
    return SEED_LEADERBOARD;
  }
}

function writeLeaderboard(entries) {
  fs.writeFileSync(LEADERBOARD_PATH, JSON.stringify(entries, null, 2));
}

const RANK_ORDER = { 'S+': 7, S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 };

function computeTotalRank(score) {
  if (score >= 950) return 'S+';
  if (score >= 850) return 'S';
  if (score >= 700) return 'A';
  if (score >= 550) return 'B';
  if (score >= 400) return 'C';
  if (score > 100) return 'D';
  return 'F';
}

function sortLeaderboard(entries) {
  return [...entries].sort((a, b) => {
    const rankDiff = (RANK_ORDER[b.totalRank] || 0) - (RANK_ORDER[a.totalRank] || 0);
    if (rankDiff !== 0) return rankDiff;
    const timeDiff = (a.totalTimeSec || 9999) - (b.totalTimeSec || 9999);
    if (timeDiff !== 0) return timeDiff;
    return (b.totalScore || 0) - (a.totalScore || 0);
  });
}

const activeRuns = new Map();

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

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

function getMissingDatasets() {
  const missing = [];
  if (eralyEvents.length < 3) missing.push('eralyEvents');
  if (wikiCases.length < 2) missing.push('wikiCases');
  if (wordleTargets.length === 0) missing.push('wordleWords');
  if (countries.length === 0) missing.push('countries');
  if (LICHESS_CSV_SIZE === 0 && fallbackChessPuzzles.length === 0) missing.push('chessPuzzles');
  return missing;
}

app.get('/api/health', (_req, res) => {
  const missing = getMissingDatasets();
  res.json({
    ok: missing.length === 0,
    wordCount: wordleWords.length,
    wordleTargetCount: wordleTargets.length,
    countryCount: countries.length,
    eralyEventCount: eralyEvents.length,
    wikiCaseCount: wikiCases.length,
    chessFallbackCount: fallbackChessPuzzles.length,
    lichessCsvAvailable: LICHESS_CSV_SIZE > 0,
    stockfishFlavor: ENGINE_FLAVOR,
    missing,
  });
});

app.get('/api/countries', (_req, res) => {
  res.json(countries);
});

app.get('/api/run/new', (_req, res) => {
  const missing = getMissingDatasets();
  if (missing.length > 0) {
    return res.status(503).json({
      error: `Game datasets not ready yet: ${missing.join(', ')}`,
      missing,
    });
  }

  const runId = crypto.randomUUID();
  const gameOrder = shuffle(['eraly', 'wordle', 'chess', 'wikitrivia', 'globle']);

  const eralySelection = shuffle(eralyEvents).slice(0, 3);
  const wordleTarget = pickRandom(wordleTargets);
  const chessPuzzles = [];
  const seenChessIds = new Set();
  for (let attempt = 0; attempt < 20 && chessPuzzles.length < 3; attempt++) {
    const p = pickRandomLichessPuzzle();
    if (!p) break;
    if (!seenChessIds.has(p.id)) {
      seenChessIds.add(p.id);
      chessPuzzles.push(p);
    }
  }
  if (chessPuzzles.length > 0) {
    const uniqueCount = chessPuzzles.length;
    while (chessPuzzles.length < 3) {
      chessPuzzles.push(chessPuzzles[chessPuzzles.length % uniqueCount]);
    }
  }
  const globleTarget = pickRandom(countries);

  const wikiShuffled = [];
  const usedWikiYears = new Set();
  for (const c of shuffle(wikiCases)) {
    if (!usedWikiYears.has(c.year)) {
      usedWikiYears.add(c.year);
      wikiShuffled.push(c);
      if (wikiShuffled.length >= 5) break;
    }
  }
  const wikiAnchor = wikiShuffled[0];
  const wikiQueue = wikiShuffled.slice(1);

  if (
    eralySelection.length === 0 ||
    !wordleTarget ||
    chessPuzzles.length === 0 ||
    !globleTarget ||
    !wikiAnchor
  ) {
    return res.status(503).json({ error: 'Unable to assemble run from current datasets' });
  }

  activeRuns.set(runId, {
    createdAt: Date.now(),
    eralyEvents: new Map(eralySelection.map((e) => [e.id, e])),
    wordleTarget,
    chessPuzzles,
    chessReviews: chessPuzzles.map(() => []),
    globleTarget,
    wikiCases: new Map(wikiShuffled.map((c) => [c.id, c])),
  });

  if (activeRuns.size > 500) {
    const cutoff = Date.now() - 4 * 60 * 60 * 1000;
    for (const [id, r] of activeRuns.entries()) {
      if (r.createdAt < cutoff) activeRuns.delete(id);
    }
  }

  res.json({
    runId,
    gameOrder,
    eraly: {
      events: eralySelection.map(({ id, title, description }) => ({
        id,
        title,
        description,
      })),
      timePerQuestionSec: 30,
      maxTimerScore: 200,
      timerPenaltyPerSec: 2,
    },
    wordle: {
      length: 5,
      maxAttempts: 6,
      dictionarySize: wordleWords.length,
    },
    chess: {
      puzzles: chessPuzzles.map((p) => ({
        id: p.id,
        title: p.title,
        theme: p.theme,
        rating: p.rating,
        fen: p.fen,
        setupMove: p.setupMove,
        totalMoves: p.solution.length,
        isMate: p.isMate,
      })),
      maxAttempts: 5,
    },
    wikitrivia: {
      anchor: wikiAnchor,
      queue: wikiQueue.map(({ id, title, category, summary }) => ({
        id,
        title,
        category,
        summary,
      })),
      maxAttempts: 4,
    },
    globle: {
      totalCountries: countries.length,
    },
  });
});

app.post('/api/eraly/guess', (req, res) => {
  const { runId, eventId, year, timedOut } = req.body;
  const run = activeRuns.get(runId);
  if (!run) return res.status(404).json({ error: 'Run not found' });

  const event = run.eralyEvents.get(eventId);
  if (!event) return res.status(404).json({ error: 'Event not found' });

  const actualYear = event.year;

  if (timedOut) {
    return res.json({
      guessedYear: null,
      actualYear,
      diff: null,
      score: 0,
      tier: 'Time Out',
    });
  }

  const guessedYear = Number(year);
  if (!Number.isFinite(guessedYear)) {
    return res.status(400).json({ error: 'Invalid year' });
  }

  const diff = Math.abs(actualYear - guessedYear);

  let score = 10;
  let tier = '3rd grader';
  if (diff === 0) {
    score = 100;
    tier = 'Time traveler';
  } else if (diff <= 5) {
    score = 85;
    tier = 'StoryTeller';
  } else if (diff <= 15) {
    score = 60;
    tier = 'Adventurer';
  } else if (diff <= 40) {
    score = 30;
    tier = 'Traveler';
  }

  res.json({
    guessedYear,
    actualYear,
    diff,
    score,
    tier,
  });
});

app.post('/api/wordle/guess', (req, res) => {
  const { runId, guess, attempt } = req.body;
  const run = activeRuns.get(runId);
  if (!run) return res.status(404).json({ error: 'Run not found' });

  const word = String(guess || '').trim().toUpperCase();
  if (word.length !== 5 || !/^[A-Z]{5}$/.test(word)) {
    return res.status(400).json({ error: 'Enter a 5-letter word' });
  }
  if (!wordleSet.has(word)) {
    return res.status(400).json({ error: 'Not in word dictionary' });
  }

  const target = run.wordleTarget;
  const result = Array(5).fill('absent');
  const targetChars = target.split('');
  const used = Array(5).fill(false);

  for (let i = 0; i < 5; i++) {
    if (word[i] === targetChars[i]) {
      result[i] = 'correct';
      used[i] = true;
    }
  }
  for (let i = 0; i < 5; i++) {
    if (result[i] === 'correct') continue;
    const idx = targetChars.findIndex((ch, j) => !used[j] && ch === word[i]);
    if (idx !== -1) {
      result[i] = 'present';
      used[idx] = true;
    }
  }

  const won = word === target;
  const reveal = won || Number(attempt) >= 6 ? target : undefined;

  res.json({
    guess: word,
    result,
    won,
    target: reveal,
  });
});

function getPuzzleFenAtStep(puzzle, stepIdx) {
  const c = new Chess(puzzle.fen);
  if (puzzle.setupMove && puzzle.setupMove.length >= 4) {
    c.move({
      from: puzzle.setupMove.slice(0, 2),
      to: puzzle.setupMove.slice(2, 4),
      promotion: puzzle.setupMove[4] || undefined,
    });
  }
  for (let i = 0; i < stepIdx; i++) {
    const sol = puzzle.solution?.[i];
    if (sol && sol.length >= 4) {
      c.move({
        from: sol.slice(0, 2),
        to: sol.slice(2, 4),
        promotion: sol[4] || undefined,
      });
    }
    const rep = puzzle.opponentReplies?.[i];
    if (rep && rep.length >= 4) {
      c.move({
        from: rep.slice(0, 2),
        to: rep.slice(2, 4),
        promotion: rep[4] || undefined,
      });
    }
  }
  return c.fen();
}

app.post('/api/chess/guess', async (req, res) => {
  const { runId, from, to, promotion, attempt, step = 0, puzzleIndex = 0 } = req.body;
  const run = activeRuns.get(runId);
  if (!run) return res.status(404).json({ error: 'Run not found' });

  const idx = Number(puzzleIndex) || 0;
  const puzzle = run.chessPuzzles?.[idx];
  if (!puzzle) return res.status(404).json({ error: 'Puzzle not found' });
  const stepIdx = Number(step) || 0;
  const expected = (puzzle.solution[stepIdx] || '').toLowerCase();
  const uci = `${from}${to}${promotion || ''}`.toLowerCase();
  const correct = Boolean(expected) && (uci === expected || uci.slice(0, 4) === expected.slice(0, 4));
  const isLastStep = correct && stepIdx + 1 >= puzzle.solution.length;
  const outOfAttempts = !correct && Number(attempt) >= 5;
  const completed = isLastStep || outOfAttempts;

  let analysis = null;
  try {
    const currentFen = getPuzzleFenAtStep(puzzle, stepIdx);
    const fullAnalysis = await rateMove({
      fen: currentFen,
      from,
      to,
      promotion: promotion || 'q',
      depth: 10,
      expectedUci: expected,
    });
    if (fullAnalysis) {
      // Never leak the best move hint while the puzzle is still unsolved
      analysis =
        correct || completed
          ? fullAnalysis
          : {
              ...fullAnalysis,
              bestMove: undefined,
              bestMoveSan: undefined,
            };

      if (!Array.isArray(run.chessReviews)) {
        run.chessReviews = run.chessPuzzles.map(() => []);
      }
      if (!Array.isArray(run.chessReviews[idx])) {
        run.chessReviews[idx] = [];
      }
      run.chessReviews[idx].push({
        step: stepIdx,
        correct,
        rating: fullAnalysis.rating,
        label: fullAnalysis.label,
        symbol: fullAnalysis.symbol,
        color: fullAnalysis.color,
        bg: fullAnalysis.bg,
        playedMove: fullAnalysis.playedMove,
        playedMoveSan: fullAnalysis.playedMoveSan,
        // Stored server-side only; summarizeReview() is only returned once completed === true
        bestMoveSan: fullAnalysis.bestMoveSan,
        cpLoss: fullAnalysis.cpLoss,
        winProbLoss: fullAnalysis.winProbLoss,
        accuracy: fullAnalysis.accuracy,
        evalAfter: fullAnalysis.evalAfter,
        explanation: fullAnalysis.explanation,
      });
    }
  } catch (err) {
    console.warn('Stockfish move rating failed:', err.message);
  }

  const review =
    completed && Array.isArray(run.chessReviews?.[idx]) && run.chessReviews[idx].length > 0
      ? summarizeReview(run.chessReviews[idx])
      : undefined;

  if (correct) {
    if (isLastStep) {
      return res.json({
        correct: true,
        completed: true,
        solution: puzzle.solution,
        analysis,
        review,
      });
    }
    return res.json({
      correct: true,
      completed: false,
      opponentMove: puzzle.opponentReplies[stepIdx],
      nextStep: stepIdx + 1,
      analysis,
    });
  }

  res.json({
    correct: false,
    completed: outOfAttempts,
    solution: outOfAttempts ? puzzle.solution : undefined,
    analysis,
    review,
  });
});

app.post('/api/wikitrivia/place', (req, res) => {
  const { runId, cardId, positionIndex, timelineIds } = req.body;
  const run = activeRuns.get(runId);
  if (!run) return res.status(404).json({ error: 'Run not found' });

  const card = run.wikiCases.get(cardId);
  if (!card) return res.status(404).json({ error: 'Card not found' });

  const placed = (timelineIds || [])
    .map((id) => run.wikiCases.get(id))
    .filter(Boolean)
    .sort((a, b) => a.year - b.year);

  const prev = positionIndex > 0 ? placed[positionIndex - 1] : null;
  const next = positionIndex < placed.length ? placed[positionIndex] : null;

  const afterPrev = !prev || card.year >= prev.year;
  const beforeNext = !next || card.year <= next.year;
  const correct = afterPrev && beforeNext;

  res.json({
    correct,
    card,
  });
});

app.post('/api/globle/guess', (req, res) => {
  const { runId, countryId } = req.body;
  const run = activeRuns.get(runId);
  if (!run) return res.status(404).json({ error: 'Run not found' });

  const guessed = countryById.get(String(countryId));
  if (!guessed) return res.status(404).json({ error: 'Country not found' });

  const target = run.globleTarget;
  const won = guessed.id === target.id;
  const distanceKm = won ? 0 : haversineKm(guessed.lat, guessed.lng, target.lat, target.lng);
  const bearing = won ? null : getBearing(guessed.lat, guessed.lng, target.lat, target.lng);
  const closeness = won ? 1 : Math.max(0.05, Number((1 - Math.min(distanceKm, 16000) / 16000).toFixed(3)));

  res.json({
    country: guessed,
    won,
    distanceKm,
    bearing,
    closeness,
  });
});

app.post('/api/globle/reveal', (req, res) => {
  const { runId } = req.body;
  const run = activeRuns.get(runId);
  if (!run) return res.status(404).json({ error: 'Run not found' });
  res.json({ target: run.globleTarget });
});

app.post('/api/wikitrivia/reveal', (req, res) => {
  const { runId } = req.body;
  const run = activeRuns.get(runId);
  if (!run) return res.status(404).json({ error: 'Run not found' });
  res.json({ cases: Array.from(run.wikiCases.values()) });
});

app.get('/api/leaderboard', (req, res) => {
  const { scope = 'global', region = 'Georgia' } = req.query;
  let entries = readLeaderboard();
  if (scope === 'regional' && region) {
    entries = entries.filter((e) => e.region.toLowerCase() === String(region).toLowerCase());
  }
  res.json(sortLeaderboard(entries));
});

app.post('/api/leaderboard', (req, res) => {
  const { playerName, region = 'Georgia', totalScore, totalTimeSec, games } = req.body;
  const name = String(playerName || '').trim().slice(0, 24);
  if (!name) return res.status(400).json({ error: 'Player name is required' });

  const score = Math.max(0, Math.min(1000, Math.round(Number(totalScore) || 0)));
  const timeSec = Math.max(1, Math.round(Number(totalTimeSec) || 1));
  const totalRank = computeTotalRank(score);

  const entry = {
    id: crypto.randomUUID(),
    playerName: name,
    region: String(region || 'Georgia'),
    totalScore: score,
    totalTimeSec: timeSec,
    totalRank,
    games: games || {},
    createdAt: new Date().toISOString(),
  };

  const entries = readLeaderboard();
  entries.push(entry);
  writeLeaderboard(entries);

  const sorted = sortLeaderboard(entries);
  const position = sorted.findIndex((e) => e.id === entry.id) + 1;

  res.status(201).json({ entry, position, leaderboard: sorted });
});

app.listen(PORT, () => {
  console.log(`Daily Trivia backend running on http://localhost:${PORT}`);
  warmEngine().then((sf) => {
    if (sf) console.log(`Stockfish 19 (${ENGINE_FLAVOR}) warmed up and ready`);
  });
  fetchWikiEralyEvents({ sampleDays: 10, saveToFile: true })
    .then((wikiEvents) => {
      if (wikiEvents.length > 0) {
        eralyEvents = wikiEvents;
        console.log(`Loaded ${wikiEvents.length} Eraly events from Wikipedia`);
      }
    })
    .catch((err) => {
      console.warn('Using cached eraly_events.json (Wikipedia fetch failed):', err.message);
    });

  fetchWikiTriviaCases({ sampleDays: 10, saveToFile: true })
    .then((cases) => {
      if (cases.length > 0) {
        wikiCases = cases;
        console.log(`Loaded ${cases.length} WikiTrivia cases from Wikipedia`);
      }
    })
    .catch((err) => {
      console.warn('Using cached wikitrivia_cases.json (Wikipedia fetch failed):', err.message);
    });

  fetchWordleWords({ saveToFile: true })
    .then(({ words, targets }) => {
      if (words.length > 0) {
        wordleWords = words;
        wordleSet = new Set(words);
        wordleTargets = targets.length > 0 ? targets : words;
        console.log(`Loaded ${words.length} Wordle words (${wordleTargets.length} targets)`);
      }
    })
    .catch((err) => {
      console.warn('Using cached wordle_words.json:', err.message);
    });
});

process.on('SIGINT', () => {
  shutdownEngine();
  process.exit(0);
});

process.on('SIGTERM', () => {
  shutdownEngine();
  process.exit(0);
});
