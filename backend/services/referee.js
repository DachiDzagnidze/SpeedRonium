// Keeps notes of what really happened in a run, so that nobody can save points they did not win.
// The points are counted in the browser with the same rules. The notes say how many there can be at most.
const START = 500;
const SKIPPED = -100;
const SLACK = 3; // seconds an answer may spend on its way without costing points

const WORDLE_TRIES = 6;
const WORDLE_PAYS = [300, 300, 200, 150, 100, 50];
const CHESS_CHANCES = 5;
const WIKI_LIVES = 3;

const sum = (list) => list.reduce((total, n) => total + n, 0);
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

/** Empty notes for a new run. Everything in them survives JSON. */
const newNotes = (run) => ({
  eraly: { answers: [] }, // { id, answer }: the answer that counted for each question
  wordle: { tries: [], won: false },
  chess: { puzzles: run.chessPuzzles.map(() => ({ wrong: 0, step: 0, won: false, last: null })) },
  wikitrivia: { cards: [] }, // { id, correct }, in the order they were placed
  globle: { wrong: [], won: false },
});

/** Marks that the player did something in a game just now. */
function touch(note) {
  note.from ??= Date.now();
  note.to = Date.now();
}

/** The player has been shown the answers of a game, so nothing they do in it from now on counts. */
function giveUp(run, game) {
  run.notes[game].closed = true;
}

/* ---------- What happened ---------- */
const wordleIsOver = (note) => note.won || note.tries.length >= WORDLE_TRIES;

/** One try at the word. A try that arrives twice, because its answer got lost, counts once. */
function noteWord(run, word, attempt) {
  const note = run.notes.wordle;
  if (note.closed || wordleIsOver(note) || note.tries[Number(attempt) - 1] === word) return;
  touch(note);
  note.tries.push(word);
  note.won = word === run.wordleTarget;
}

/** One chess move. The same goes for a move that arrives twice. */
function noteMove(run, idx, { step, move, attempt, correct }) {
  const note = run.notes.chess.puzzles[idx];
  const id = `${attempt} ${step} ${move}`;
  if (run.notes.chess.closed || note.won || note.wrong >= CHESS_CHANCES || note.last === id) return;
  touch(run.notes.chess);
  note.last = id;
  if (!correct) note.wrong += 1;
  else if (step === note.step) {
    note.step += 1;
    note.won = note.step >= run.chessPuzzles[idx].solution.length;
  }
}

const wikiMisses = (note) => note.cards.filter((c) => !c.correct).length;

function noteCard(run, id, correct) {
  const note = run.notes.wikitrivia;
  if (note.closed || wikiMisses(note) >= WIKI_LIVES) return;
  touch(note);
  note.cards.push({ id, correct });
}

function noteCountry(run, id) {
  const note = run.notes.globle;
  if (note.closed || note.won) return;
  touch(note);
  if (id === run.globleTarget.id) note.won = true;
  else if (!note.wrong.includes(id)) note.wrong.push(id);
}

/* ---------- What it is worth ---------- */
/** The time a game took at the very least: from the first answer to the last one. */
const secondsOf = (note) => (note.from ? Math.max(0, Math.floor((note.to - note.from) / 1000) - SLACK) : 0);
const timeBonus = (note, pool, perSecond) => Math.max(0, pool - perSecond * secondsOf(note));

// Points a game can have brought at most, or null while it is not decided.
const WORTH = {
  eraly(note, run) {
    if (note.answers.length < run.eralyEvents.size) return null;
    return Math.round((sum(note.answers.map((a) => a.answer.score)) + timeBonus(note, 200, 2)) / 5);
  },
  wordle(note) {
    if (!wordleIsOver(note)) return null;
    return Math.round(((note.won ? WORDLE_PAYS[note.tries.length - 1] : 0) + timeBonus(note, 200, 1)) / 5);
  },
  chess(note) {
    if (note.puzzles.some((p) => !p.won && p.wrong < CHESS_CHANCES)) return null;
    const points = Math.round(sum(note.puzzles.map((p) => (p.won ? 100 - p.wrong * 20 : 0))) / note.puzzles.length);
    return Math.max(SKIPPED, points - 2 * secondsOf(note));
  },
  wikitrivia(note, run) {
    const total = run.wikiCards.size - 1;
    const misses = wikiMisses(note);
    const right = note.cards.length - misses;
    if (misses < WIKI_LIVES && note.cards.length === total) return Math.round((Math.round(320 - (misses * 320) / total) + timeBonus(note, 180, 2)) / 5);
    // Out of lives, or out of time with some cards in place: the cards count, the clock does not.
    return misses >= WIKI_LIVES || right > 0 ? Math.round(Math.round((right * 320) / total) / 5) : null;
  },
  globle(note) {
    return note.won ? Math.round((Math.max(0, 300 - note.wrong.length) + timeBonus(note, 200, 1)) / 5) : null;
  },
};

/** Checks what the browser says about a run: never more points and never less time than the notes allow. */
function judge(run, { score, timeSec }) {
  const games = Object.keys(WORTH);
  const most = clamp(START + sum(games.map((game) => WORTH[game](run.notes[game], run) ?? SKIPPED)), 0, 1000);
  const least = Math.max(1, sum(games.map((game) => secondsOf(run.notes[game]))));
  return {
    score: clamp(Math.round(Number(score)) || 0, 0, most),
    timeSec: clamp(Math.round(Number(timeSec)) || least, least, 3600),
  };
}

module.exports = { newNotes, noteWord, wordleIsOver, noteMove, noteCard, noteCountry, touch, giveUp, judge, CHESS_CHANCES };
