require('dotenv').config({
  path:
  require('path').join(__dirname, 'leaderboards.env')
});

const pool = require('./db/pool.cjs')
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
const { loadRuns, saveRuns } = require('./services/run_store.js');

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
const { fetchLichessPuzzles, isOpponentInCheck } = require('./data/fetch_lichess_puzzles.js');
const { FALLBACK_COUNTRIES } = require('./data/countries.js');

// Curated recognizable everyday 5-letter English target words (all verified in wordleSet)
const COMMON_TARGETS = [
  'ABOUT', 'ABOVE', 'ABUSE', 'ACTOR', 'ACUTE', 'ADMIT', 'ADOPT', 'ADULT', 'AFTER', 'AGAIN',
  'AGENT', 'AGREE', 'AHEAD', 'ALARM', 'ALBUM', 'ALERT', 'ALIEN', 'ALIKE', 'ALIVE', 'ALLOW',
  'ALONE', 'ALONG', 'ALTER', 'AMONG', 'ANGEL', 'ANGER', 'ANGLE', 'ANGRY', 'APART', 'APPLE',
  'APPLY', 'ARENA', 'ARGUE', 'ARISE', 'ARMOR', 'ARRAY', 'ARROW', 'ASIDE', 'ASSET', 'AUDIO',
  'AVOID', 'AWAKE', 'AWARD', 'AWARE', 'BADLY', 'BAKER', 'BASIC', 'BASIS', 'BEACH', 'BEARD',
  'BEAST', 'BEGAN', 'BEGIN', 'BEGUN', 'BEING', 'BELOW', 'BENCH', 'BERRY', 'BIRTH', 'BLACK',
  'BLADE', 'BLAME', 'BLANK', 'BLAST', 'BLIND', 'BLOCK', 'BLOOD', 'BLOOM', 'BOARD', 'BOAST',
  'BONUS', 'BOOST', 'BOOTH', 'BOUND', 'BRAIN', 'BRAND', 'BRAVE', 'BREAD', 'BREAK', 'BREED',
  'BRICK', 'BRIDE', 'BRIEF', 'BRING', 'BROAD', 'BROKE', 'BROWN', 'BRUSH', 'BUILD', 'BUILT',
  'BUNCH', 'BUYER', 'CABIN', 'CABLE', 'CAMEL', 'CANDY', 'CARRY', 'CATCH', 'CAUSE', 'CHAIN',
  'CHAIR', 'CHALK', 'CHARM', 'CHART', 'CHASE', 'CHEAP', 'CHECK', 'CHEEK', 'CHEER', 'CHESS',
  'CHEST', 'CHICK', 'CHIEF', 'CHILD', 'CHILL', 'CHOSE', 'CIVIL', 'CLAIM', 'CLASS', 'CLEAN',
  'CLEAR', 'CLERK', 'CLICK', 'CLIFF', 'CLIMB', 'CLOCK', 'CLOSE', 'CLOTH', 'CLOUD', 'CLOWN',
  'COACH', 'COAST', 'COLOR', 'COMIC', 'COUCH', 'COULD', 'COUNT', 'COURT', 'COVER', 'CRACK',
  'CRAFT', 'CRANE', 'CRASH', 'CRAZY', 'CREAM', 'CRIME', 'CROSS', 'CROWD', 'CROWN', 'CRUEL',
  'CRUSH', 'CURVE', 'CYCLE', 'DAILY', 'DANCE', 'DEALT', 'DEATH', 'DEBUT', 'DELAY', 'DEPTH',
  'DIRTY', 'DOING', 'DONUT', 'DOUBT', 'DOZEN', 'DRAFT', 'DRAIN', 'DRAMA', 'DRAWN', 'DREAM',
  'DRESS', 'DRIFT', 'DRILL', 'DRINK', 'DRIVE', 'DROVE', 'EAGER', 'EAGLE', 'EARLY', 'EARTH',
  'EIGHT', 'ELBOW', 'ELITE', 'EMPTY', 'ENEMY', 'ENJOY', 'ENTER', 'ENTRY', 'EQUAL', 'ERROR',
  'EVENT', 'EVERY', 'EXACT', 'EXIST', 'EXTRA', 'FABLE', 'FAINT', 'FAITH', 'FALSE', 'FANCY',
  'FAULT', 'FAVOR', 'FEAST', 'FIBER', 'FIELD', 'FIFTH', 'FIFTY', 'FIGHT', 'FINAL', 'FIRST',
  'FLAME', 'FLASH', 'FLEET', 'FLESH', 'FLOAT', 'FLOOD', 'FLOOR', 'FLOUR', 'FLUID', 'FOCUS',
  'FORCE', 'FORTH', 'FORTY', 'FORUM', 'FOUND', 'FRAME', 'FRAUD', 'FRESH', 'FRONT', 'FROST',
  'FRUIT', 'FULLY', 'FUNNY', 'GHOST', 'GIANT', 'GIVEN', 'GLASS', 'GLOBE', 'GLORY', 'GLOVE',
  'GOING', 'GRACE', 'GRADE', 'GRAIN', 'GRAND', 'GRANT', 'GRAPE', 'GRASS', 'GRAVE', 'GREAT',
  'GREEN', 'GRIEF', 'GROSS', 'GROUP', 'GROWN', 'GUARD', 'GUESS', 'GUEST', 'GUIDE', 'GUILT',
  'HABIT', 'HAPPY', 'HARSH', 'HEART', 'HEAVY', 'HELLO', 'HENCE', 'HONEY', 'HONOR', 'HORSE',
  'HOTEL', 'HOUSE', 'HUMAN', 'HUMOR', 'HURRY', 'IDEAL', 'IMAGE', 'INDEX', 'INNER', 'INPUT',
  'ISSUE', 'IVORY', 'JELLY', 'JEWEL', 'JOINT', 'JOKER', 'JUDGE', 'JUICE', 'KNIFE', 'KNOCK',
  'KNOWN', 'LABEL', 'LARGE', 'LASER', 'LATER', 'LAUGH', 'LAYER', 'LEARN', 'LEASE', 'LEAST',
  'LEAVE', 'LEGAL', 'LEMON', 'LEVEL', 'LIGHT', 'LIMIT', 'LINEN', 'LIVER', 'LOCAL', 'LOGIC',
  'LOOSE', 'LOVER', 'LOWER', 'LOYAL', 'LUCKY', 'LUNCH', 'MAGIC', 'MAJOR', 'MAKER', 'MANGO',
  'MAPLE', 'MARCH', 'MARRY', 'MATCH', 'MAYBE', 'MAYOR', 'MEANT', 'MEDAL', 'MEDIA', 'MELON',
  'MERCY', 'METAL', 'MIGHT', 'MINOR', 'MINUS', 'MODEL', 'MONEY', 'MONTH', 'MORAL', 'MOTOR',
  'MOUNT', 'MOUSE', 'MOUTH', 'MOVIE', 'MUSIC', 'NAIVE', 'NERVE', 'NEVER', 'NIGHT', 'NOBLE',
  'NOISE', 'NORTH', 'NOTED', 'NOVEL', 'NURSE', 'OCEAN', 'OFFER', 'OFTEN', 'OLIVE', 'ONION',
  'OPERA', 'ORBIT', 'ORDER', 'OTHER', 'OUGHT', 'OWNER', 'PAINT', 'PANEL', 'PANIC', 'PAPER',
  'PARTY', 'PASTA', 'PATCH', 'PAUSE', 'PEACE', 'PEACH', 'PEARL', 'PENNY', 'PHASE', 'PHONE',
  'PHOTO', 'PIANO', 'PIECE', 'PILOT', 'PITCH', 'PIZZA', 'PLACE', 'PLAIN', 'PLANE', 'PLANT',
  'PLATE', 'PLAZA', 'POINT', 'POUND', 'POWER', 'PRESS', 'PRICE', 'PRIDE', 'PRIME', 'PRINT',
  'PRIOR', 'PRIZE', 'PROOF', 'PROUD', 'PROVE', 'PULSE', 'PUNCH', 'PUPPY', 'QUEEN', 'QUEST',
  'QUICK', 'QUIET', 'QUITE', 'QUOTE', 'RADAR', 'RADIO', 'RAINY', 'RAISE', 'RALLY', 'RANGE',
  'RAPID', 'RATIO', 'REACH', 'REACT', 'READY', 'REALM', 'REBEL', 'REFER', 'RELAX', 'REPLY',
  'RIDER', 'RIDGE', 'RIFLE', 'RIGHT', 'RIVAL', 'RIVER', 'ROAST', 'ROBOT', 'ROCKY', 'ROGER',
  'ROUGH', 'ROUND', 'ROUTE', 'ROYAL', 'RUGBY', 'RULER', 'RURAL', 'SADLY', 'SALAD', 'SALON',
  'SANDY', 'SAUCE', 'SCALE', 'SCARE', 'SCARF', 'SCENE', 'SCENT', 'SCOPE', 'SCORE', 'SCOUT',
  'SENSE', 'SERVE', 'SEVEN', 'SHADE', 'SHAKE', 'SHALL', 'SHAME', 'SHAPE', 'SHARE', 'SHARK',
  'SHARP', 'SHEEP', 'SHEET', 'SHELF', 'SHELL', 'SHIFT', 'SHINE', 'SHIRT', 'SHOCK', 'SHOOT',
  'SHORT', 'SHOUT', 'SHOWN', 'SIGHT', 'SILLY', 'SINCE', 'SIXTH', 'SIXTY', 'SKILL', 'SKIRT',
  'SLAVE', 'SLEEP', 'SLICE', 'SLIDE', 'SLOPE', 'SMALL', 'SMART', 'SMELL', 'SMILE', 'SMOKE',
  'SNAKE', 'SOLAR', 'SOLID', 'SOLVE', 'SORRY', 'SOUND', 'SOUTH', 'SPACE', 'SPARE', 'SPARK',
  'SPEAK', 'SPEED', 'SPEND', 'SPENT', 'SPICE', 'SPINE', 'SPLIT', 'SPOKE', 'SPOON', 'SPORT',
  'SQUAD', 'STAFF', 'STAGE', 'STAIN', 'STAKE', 'STAMP', 'STAND', 'STARE', 'START', 'STATE',
  'STEAK', 'STEAL', 'STEAM', 'STEEL', 'STEEP', 'STICK', 'STIFF', 'STILL', 'STOCK', 'STONE',
  'STOOD', 'STORE', 'STORM', 'STORY', 'STRIP', 'STUCK', 'STUDY', 'STUFF', 'STYLE', 'SUGAR',
  'SUITE', 'SUNNY', 'SUPER', 'SURGE', 'SWAMP', 'SWEAR', 'SWEAT', 'SWEET', 'SWELL', 'SWIFT',
  'SWING', 'SWORD', 'TABLE', 'TASTE', 'TEACH', 'TEETH', 'THANK', 'THEFT', 'THEIR', 'THEME',
  'THERE', 'THESE', 'THICK', 'THIEF', 'THING', 'THINK', 'THIRD', 'THOSE', 'THREE', 'THREW',
  'THROW', 'THUMB', 'TIGER', 'TIGHT', 'TIMER', 'TIRED', 'TITLE', 'TOAST', 'TODAY', 'TOKEN',
  'TOPIC', 'TOTAL', 'TOUCH', 'TOUGH', 'TOWEL', 'TOWER', 'TOXIC', 'TRACE', 'TRACK', 'TRADE',
  'TRAIL', 'TRAIN', 'TRASH', 'TREAT', 'TREND', 'TRIAL', 'TRIBE', 'TRICK', 'TRIED', 'TRUCK',
  'TRULY', 'TRUMP', 'TRUST', 'TRUTH', 'TUTOR', 'TWICE', 'TWIST', 'UNCLE', 'UNDER', 'UNION',
  'UNITY', 'UNTIL', 'UPPER', 'UPSET', 'URBAN', 'USAGE', 'USUAL', 'VALID', 'VALUE', 'VAULT',
  'VIDEO', 'VIRUS', 'VISIT', 'VITAL', 'VIVID', 'VOCAL', 'VOICE', 'WASTE', 'WATCH', 'WATER',
  'WHEEL', 'WHERE', 'WHICH', 'WHILE', 'WHITE', 'WHOLE', 'WHOSE', 'WIDTH', 'WOMAN', 'WORLD',
  'WORRY', 'WORSE', 'WORST', 'WORTH', 'WOULD', 'WOUND', 'WRITE', 'WRONG', 'WROTE', 'YACHT',
  'YIELD', 'YOUNG', 'YOUTH', 'ZEBRA'
];

const filteredCommonTargets = COMMON_TARGETS.filter((w) => wordleSet.has(w));
if (wordleWords.length === 0) {
  wordleWords = [...COMMON_TARGETS];
  wordleSet = new Set(wordleWords);
}
let wordleTargets = filteredCommonTargets.length > 0 ? filteredCommonTargets : [...COMMON_TARGETS];

let eralyEvents = loadJson('eraly_events.json', []);
const { fetchWikiEralyEvents } = require('./data/eraly_events.js');
// Written by data/build_wiki_deck.js
const wikiDeck = loadJson('wikitrivia_deck.json', []);
function isValidPuzzlePosition(p) {
  if (!p || !p.fen || !Array.isArray(p.solution) || p.solution.length === 0) return false;
  try {
    const c = new Chess(p.fen);
    if (p.setupMove && p.setupMove.length >= 4) {
      const m = c.move({
        from: p.setupMove.slice(0, 2),
        to: p.setupMove.slice(2, 4),
        promotion: p.setupMove[4] || undefined,
      });
      if (!m) return false;
    }
    return !isOpponentInCheck(c.fen());
  } catch {
    return false;
  }
}

const loadedChessPuzzles = loadJson('chess_puzzles.json', []);
let fallbackChessPuzzles = (
  Array.isArray(loadedChessPuzzles) && loadedChessPuzzles.length > 0
    ? loadedChessPuzzles
    : FALLBACK_CHESS_PUZZLES
).filter(isValidPuzzlePosition);
if (fallbackChessPuzzles.length === 0) {
  fallbackChessPuzzles = FALLBACK_CHESS_PUZZLES.filter(isValidPuzzlePosition);
}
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

const activeRuns = loadRuns(); // also written to disk, so a restart does not end a run
const recentChessPuzzleIds = [];
const RECENT_CHESS_LIMIT = 15;

function hasSpoilerDate(text) {
  const s = String(text || '');
  return (
    /\b\d{3,4}s?\b/.test(s) ||
    /\b(from|since|until|in|between|c\.|circa|born|died)\s+\d/i.test(s) ||
    /\b\d{1,2}(st|nd|rd|th)[\s-]*century\b/i.test(s) ||
    /\b(1\d|20)\d*$/.test(s)
  );
}

function hasNearbyYear(text, year) {
  const matches = String(text || '').match(/(?<![,\d])(1\d{3}|20\d{2})(?![,\d])/g);
  if (!matches) return false;
  return matches.some((m) => Math.abs(Number(m) - year) <= 10);
}

function isCleanEventForRun(title, text, year) {
  if (!title || !text || !Number.isFinite(year)) return false;
  if (hasNearbyYear(title, year) || hasNearbyYear(text, year)) return false;
  if (/\b(1\d{3}|20\d{2})\b/.test(title)) return false;
  return true;
}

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

// One event from each stretch of history, so a run travels through time instead of
// asking about three recent decades.
const ERALY_PERIODS = [[1, 1799], [1800, 1944], [1945, 2026]];

function pickEralyEvents(pool) {
  const picked = [];
  for (const [from, to] of ERALY_PERIODS) {
    const options = pool.filter((e) => e.year >= from && e.year <= to);
    if (options.length > 0) picked.push(pickRandom(options));
  }
  for (const e of shuffle(pool)) {
    if (picked.length >= 3) break;
    if (!picked.includes(e)) picked.push(e);
  }
  return shuffle(picked);
}

// Nine cards from all of history: one starts on the timeline, eight are dealt.
// Each period gives a few, so no run is about the 20th century alone.
const WIKI_PERIODS = [
  { until: 1500, cards: 2 },
  { until: 1800, cards: 1 },
  { until: 1900, cards: 2 },
  { until: 1960, cards: 2 },
  { until: Infinity, cards: 2 },
];
const WIKI_YEAR_GAP = 10; // events closer than this would be a coin toss
const WIKI_REMEMBER = 120; // cards that do not come back for a while
const recentWikiIds = [];

function pickWikiCards() {
  const chosen = [];
  const takes = (card, gap) => chosen.every((c) => c.id !== card.id && Math.abs(c.year - card.year) >= gap);
  let from = -Infinity;
  for (const { until, cards } of WIKI_PERIODS) {
    const period = shuffle(wikiDeck.filter((c) => c.year >= from && c.year < until));
    const fresh = period.filter((c) => !recentWikiIds.includes(c.id));
    from = until;
    let left = cards;
    // Relax the wishes one at a time if a period runs dry.
    for (const [source, gap] of [[fresh, WIKI_YEAR_GAP], [period, WIKI_YEAR_GAP], [period, 1]]) {
      for (const card of source) {
        if (left === 0) break;
        if (!takes(card, gap)) continue;
        chosen.push(card);
        left -= 1;
      }
    }
  }
  recentWikiIds.push(...chosen.map((c) => c.id));
  recentWikiIds.splice(0, Math.max(0, recentWikiIds.length - WIKI_REMEMBER));
  return shuffle(chosen);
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
  if (wikiDeck.length < 2) missing.push('wikiDeck');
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
    wikiDeckCount: wikiDeck.length,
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

  const cleanEralyPool = eralyEvents.filter((e) => isCleanEventForRun(e.title, e.description, e.year));
  const eralySelection = pickEralyEvents(cleanEralyPool.length >= 3 ? cleanEralyPool : eralyEvents);
  const wordleTarget = pickRandom(wordleTargets);
  const chessPuzzles = [];
  const seenChessIds = new Set();
  if (LICHESS_CSV_SIZE > 0) {
    for (let attempt = 0; attempt < 25 && chessPuzzles.length < 3; attempt++) {
      const p = pickRandomLichessPuzzle();
      if (!p) break;
      if (!seenChessIds.has(p.id) && !recentChessPuzzleIds.includes(p.id)) {
        seenChessIds.add(p.id);
        chessPuzzles.push(p);
      }
    }
  } else {
    const freshFallback = fallbackChessPuzzles.filter((p) => !recentChessPuzzleIds.includes(p.id));
    const pool = shuffle(freshFallback.length >= 3 ? freshFallback : fallbackChessPuzzles);
    for (const fb of pool) {
      if (seenChessIds.has(fb.id)) continue;
      seenChessIds.add(fb.id);
      chessPuzzles.push({
        ...fb,
        setupMove: fb.setupMove ?? null,
        opponentReplies: Array.isArray(fb.opponentReplies) ? fb.opponentReplies : [],
        isMate: fb.isMate ?? true,
      });
      if (chessPuzzles.length >= 3) break;
    }
  }
  if (chessPuzzles.length > 0) {
    const uniqueCount = chessPuzzles.length;
    while (chessPuzzles.length < 3) {
      chessPuzzles.push(chessPuzzles[chessPuzzles.length % uniqueCount]);
    }
    for (const p of chessPuzzles) {
      if (!recentChessPuzzleIds.includes(p.id)) recentChessPuzzleIds.push(p.id);
    }
    while (recentChessPuzzleIds.length > Math.min(RECENT_CHESS_LIMIT, Math.max(0, fallbackChessPuzzles.length - 3))) {
      recentChessPuzzleIds.shift();
    }
  }
  const globleTarget = pickRandom(countries);

  const wikiCards = pickWikiCards();
  const [wikiAnchor, ...wikiQueue] = wikiCards;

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
    wikiCards: new Map(wikiCards.map((c) => [c.id, c])),
  });

  if (activeRuns.size > 500) {
    const cutoff = Date.now() - 4 * 60 * 60 * 1000;
    for (const [id, r] of activeRuns.entries()) {
      if (r.createdAt < cutoff) activeRuns.delete(id);
    }
  }
  saveRuns(activeRuns);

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
      // No year and no story here: both would give the answer away.
      queue: wikiQueue.map(({ id, title, category, icon, image }) => ({
        id,
        title,
        category,
        icon,
        image,
      })),
      maxAttempts: 3,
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

  // Smooth, fair scoring curve without harsh cliff drops
  let score;
  if (diff === 0) {
    score = 100;
  } else if (diff <= 10) {
    score = Math.round(100 - diff * 1.5); // 100 -> 85
  } else if (diff <= 25) {
    score = Math.round(85 - (diff - 10) * 1.0); // 85 -> 70
  } else if (diff <= 60) {
    score = Math.round(70 - (diff - 25) * (20 / 35)); // 70 -> 50
  } else if (diff <= 150) {
    score = Math.round(50 - (diff - 60) * (25 / 90)); // 50 -> 25
  } else if (diff <= 400) {
    score = Math.round(25 - (diff - 150) * (15 / 250)); // 25 -> 10
  } else {
    score = Math.max(5, Math.round(10 - (diff - 400) / 200));
  }

  let tier = 'Explorer';
  if (diff === 0) {
    tier = 'Time traveler';
  } else if (diff <= 10) {
    tier = 'StoryTeller';
  } else if (diff <= 30) {
    tier = 'Adventurer';
  } else if (diff <= 100) {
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
    return res.status(400).json({ error: `${word} is not in the word list` });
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

// The answers for a game the clock ended, like the globle and wikitrivia ones further down.
app.post('/api/wordle/reveal', (req, res) => {
  const run = activeRuns.get(req.body.runId);
  if (!run) return res.status(404).json({ error: 'Run not found' });
  res.json({ target: run.wordleTarget });
});

app.post('/api/chess/reveal', (req, res) => {
  const run = activeRuns.get(req.body.runId);
  if (!run) return res.status(404).json({ error: 'Run not found' });
  const puzzle = run.chessPuzzles?.[Number(req.body.puzzleIndex) || 0];
  if (!puzzle) return res.status(404).json({ error: 'Puzzle not found' });
  res.json({ solution: puzzle.solution });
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
  let isAltMate = false;
  if (puzzle.isMate && puzzle.solution.length === 1 && stepIdx === 0) {
    try {
      const checkBoard = new Chess(getPuzzleFenAtStep(puzzle, stepIdx));
      const piece = checkBoard.get(from);
      const mv = checkBoard.move({
        from,
        to,
        promotion: piece && piece.type === 'p' && (to[1] === '8' || to[1] === '1') ? promotion || 'q' : undefined,
      });
      isAltMate = Boolean(mv && checkBoard.isCheckmate());
    } catch {
      isAltMate = false;
    }
  }
  const correct =
    isAltMate ||
    (Boolean(expected) && (uci === expected || uci.slice(0, 4) === expected.slice(0, 4)));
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
      saveRuns(activeRuns);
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

  const card = run.wikiCards.get(cardId);
  if (!card) return res.status(404).json({ error: 'Card not found' });

  const placed = (Array.isArray(timelineIds) ? timelineIds : [])
    .map((id) => run.wikiCards.get(id))
    .filter((c) => c && c.id !== card.id)
    .sort((a, b) => a.year - b.year);
  if (!Number.isInteger(positionIndex) || positionIndex < 0 || positionIndex > placed.length) {
    return res.status(400).json({ error: 'Invalid position' });
  }

  const before = placed[positionIndex - 1];
  const after = placed[positionIndex];
  const correct = (!before || before.year <= card.year) && (!after || card.year <= after.year);
  res.json({ correct, card });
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
  res.json({ cases: Array.from(run.wikiCards.values()) });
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

  fetchWordleWords({ saveToFile: true })
    .then(({ words }) => {
      if (words.length > 0) {
        wordleWords = words;
        wordleSet = new Set(words);
        // Keep targets strictly from curated everyday words so obscure words are never picked
        const curated = COMMON_TARGETS.filter((w) => wordleSet.has(w));
        wordleTargets = curated.length > 0 ? curated : [...COMMON_TARGETS];
        console.log(`Loaded ${words.length} Wordle words (${wordleTargets.length} curated common targets)`);
      }
    })
    .catch((err) => {
      console.warn('Using cached wordle_words.json:', err.message);
    });

  fetchLichessPuzzles({ saveToFile: true })
    .then((puzzles) => {
      const valid = puzzles.filter(isValidPuzzlePosition);
      if (valid.length >= 20) {
        fallbackChessPuzzles = valid;
        console.log(`Loaded ${valid.length} verified Lichess (Stockfish) chess puzzles`);
      }
    })
    .catch((err) => {
      console.warn('Using cached chess_puzzles.json:', err.message);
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
