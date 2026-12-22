const { spawn } = require('node:child_process');
const initStockfish = require('stockfish');
const { Chess } = require('chess.js');

const PIECE_VALUES = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const RATING_META = {
  brilliant: {
    rating: 'brilliant',
    label: 'Brilliant',
    symbol: '!!',
    color: '#22d3ee',
    bg: 'rgba(34, 211, 238, 0.16)',
  },
  great: {
    rating: 'great',
    label: 'Great',
    symbol: '!',
    color: '#3b82f6',
    bg: 'rgba(59, 130, 246, 0.16)',
  },
  tricky: {
    rating: 'tricky',
    label: 'Tricky',
    symbol: '!?',
    color: '#a855f7',
    bg: 'rgba(168, 85, 247, 0.16)',
  },
  best: {
    rating: 'best',
    label: 'Best Move',
    symbol: '★',
    color: '#81b64c',
    bg: 'rgba(129, 182, 76, 0.16)',
  },
  excellent: {
    rating: 'excellent',
    label: 'Excellent',
    symbol: '✓',
    color: '#96bc4b',
    bg: 'rgba(150, 188, 75, 0.16)',
  },
  good: {
    rating: 'good',
    label: 'Good',
    symbol: '○',
    color: '#95b776',
    bg: 'rgba(149, 183, 118, 0.14)',
  },
  miss: {
    rating: 'miss',
    label: 'Miss',
    symbol: '×',
    color: '#ff7769',
    bg: 'rgba(255, 119, 105, 0.16)',
  },
  inaccuracy: {
    rating: 'inaccuracy',
    label: 'Inaccuracy',
    symbol: '?!',
    color: '#f7c045',
    bg: 'rgba(247, 192, 69, 0.16)',
  },
  mistake: {
    rating: 'mistake',
    label: 'Mistake',
    symbol: '?',
    color: '#e58f2a',
    bg: 'rgba(229, 143, 42, 0.16)',
  },
  blunder: {
    rating: 'blunder',
    label: 'Blunder',
    symbol: '??',
    color: '#ca3431',
    bg: 'rgba(202, 52, 49, 0.18)',
  },
};

const ENGINE_FLAVOR = 'lite-single';
const EVAL_CACHE_LIMIT = 250;
const DEFAULT_BEFORE_MOVETIME_MS = 260;
const DEFAULT_AFTER_MOVETIME_MS = 160;
const DEFAULT_TIMEOUT_MS = 450;

let engine = null;
let engineBuffer = '';
let engineReadyPromise = null;
let activeHandler = null;
let currentMultiPv = 1;
let commandQueue = Promise.resolve();
const evalCache = new Map();

function sendCommand(proc, cmd) {
  if (!proc || proc.killed || !proc.stdin || !proc.stdin.writable) {
    throw new Error('Stockfish process is not writable');
  }
  proc.stdin.write(`${cmd}\n`);
}

function getEngine() {
  if (engine && !engine.killed && engineReadyPromise) return engineReadyPromise;

  engineReadyPromise = new Promise((resolve, reject) => {
    try {
      const enginePath = initStockfish.findEngine(ENGINE_FLAVOR);
      // Spawn in a child process so Stockfish's Emscripten bundle never mutates
      // Node globals (e.g. global.fetch) or blocks the Express event loop.
      const proc = spawn(process.execPath, [enginePath], {
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      engine = proc;
      engineBuffer = '';

      const handleLine = (line) => {
        if (!line) return;
        if (activeHandler) activeHandler(line);
      };

      proc.stdout.on('data', (chunk) => {
        engineBuffer += chunk.toString('utf8');
        const lines = engineBuffer.split(/\r?\n/);
        engineBuffer = lines.pop() || '';
        for (const line of lines) handleLine(line.trim());
      });

      proc.on('exit', () => {
        if (engine === proc) {
          engine = null;
          engineReadyPromise = null;
          activeHandler = null;
        }
      });

      proc.on('error', (err) => {
        if (engine === proc) {
          engine = null;
          engineReadyPromise = null;
          activeHandler = null;
        }
        reject(err);
      });

      const timer = setTimeout(() => {
        activeHandler = null;
        reject(new Error('Stockfish initialization timed out'));
      }, 15000);

      activeHandler = (line) => {
        if (line === 'readyok') {
          clearTimeout(timer);
          activeHandler = null;
          resolve(proc);
        }
      };

      sendCommand(proc, 'uci');
      sendCommand(proc, 'setoption name Hash value 16');
      sendCommand(proc, 'setoption name MultiPV value 2');
      currentMultiPv = 2;
      sendCommand(proc, 'isready');
    } catch (err) {
      engine = null;
      engineReadyPromise = null;
      reject(err);
    }
  });

  return engineReadyPromise;
}

function warmEngine() {
  return getEngine().catch((err) => {
    console.warn('Stockfish warmup failed:', err.message);
    return null;
  });
}

function cacheGet(key) {
  if (!evalCache.has(key)) return null;
  const val = evalCache.get(key);
  evalCache.delete(key);
  evalCache.set(key, val);
  return val;
}

function cacheSet(key, value) {
  if (evalCache.has(key)) evalCache.delete(key);
  evalCache.set(key, value);
  if (evalCache.size > EVAL_CACHE_LIMIT) {
    const oldestKey = evalCache.keys().next().value;
    evalCache.delete(oldestKey);
  }
}

function shutdownEngine() {
  if (engine) {
    try {
      if (engine.stdin && engine.stdin.writable) {
        engine.stdin.write('quit\n');
      }
      engine.kill('SIGTERM');
    } catch {
      // ignore termination errors on exit
    }
    engine = null;
    engineBuffer = '';
    engineReadyPromise = null;
    activeHandler = null;
  }
}

function parseInfoLine(line) {
  if (!line.startsWith('info ')) return null;
  if (!line.includes(' score ')) return null;
  if (line.includes(' upperbound ') || line.includes(' lowerbound ')) return null;

  const depthMatch = line.match(/\bdepth (\d+)/);
  const multiPvMatch = line.match(/\bmultipv (\d+)/);
  const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/);
  const pvMatch = line.match(/\bpv (.+)$/);
  if (!depthMatch || !scoreMatch) return null;

  const depth = Number(depthMatch[1]);
  const multipv = multiPvMatch ? Number(multiPvMatch[1]) : 1;
  const type = scoreMatch[1];
  const value = Number(scoreMatch[2]);
  const pv = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];

  return {
    depth,
    multipv,
    type,
    value,
    cp: scoreToComparableCp(type, value),
    mate: type === 'mate' ? value : null,
    pv,
  };
}

function scoreToComparableCp(type, value) {
  if (type === 'mate') {
    if (value === 0) return -10000;
    return value > 0 ? 10000 - value * 10 : -10000 - value * 10;
  }
  return value;
}

function cpToWinProb(type, value) {
  if (type === 'mate') {
    if (value > 0) return 100;
    if (value < 0) return 0;
    return 0;
  }
  const clamped = Math.max(-1000, Math.min(1000, value));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

function formatScore(type, value, perspective = 'w') {
  const sign = perspective === 'b' ? -1 : 1;
  if (type === 'mate') {
    if (value === 0) return '#';
    const v = value * sign;
    return v > 0 ? `M${v}` : `-M${Math.abs(v)}`;
  }
  const pawns = ((value * sign) / 100).toFixed(2);
  return value * sign >= 0 ? `+${pawns}` : pawns;
}

function negateEval(ev) {
  if (!ev) return null;
  const value = ev.value === 0 ? 0 : -ev.value;
  return {
    type: ev.type,
    value,
    cp: ev.type === 'mate' && ev.value === 0 ? 10000 : -ev.cp,
    mate: ev.mate === null ? null : ev.mate === 0 ? 0 : -ev.mate,
  };
}

function evaluatePosition(
  fen,
  { depth = 10, multiPv = 2, moveTimeMs = DEFAULT_BEFORE_MOVETIME_MS, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const cacheKey = `${fen}|${depth}|${multiPv}`;
  const cached = cacheGet(cacheKey);
  if (cached) return Promise.resolve(cached);

  const run = async () => {
    const cachedAgain = cacheGet(cacheKey);
    if (cachedAgain) return cachedAgain;

    const sf = await getEngine();
    return new Promise((resolve, reject) => {
      const byMultiPv = new Map();
      let settled = false;

      const finish = (err, result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        activeHandler = null;
        if (err) reject(err);
        else {
          if (result && result.lines.length > 0) cacheSet(cacheKey, result);
          resolve(result);
        }
      };

      const timer = setTimeout(() => {
        try {
          sendCommand(sf, 'stop');
        } catch {
          // ignore
        }
        if (byMultiPv.size > 0) {
          const lines = Array.from(byMultiPv.values()).sort((a, b) => a.multipv - b.multipv);
          finish(null, {
            bestMove: lines[0]?.pv?.[0] || null,
            lines,
          });
        } else {
          finish(new Error('Stockfish evaluation timed out'));
        }
      }, timeoutMs);

      activeHandler = (line) => {
        const info = parseInfoLine(line);
        if (info) {
          const prev = byMultiPv.get(info.multipv);
          if (!prev || info.depth >= prev.depth) {
            byMultiPv.set(info.multipv, info);
          }
          return;
        }

        if (line.startsWith('bestmove ')) {
          const parts = line.split(/\s+/);
          const bestMove = parts[1] && parts[1] !== '(none)' ? parts[1] : null;
          const lines = Array.from(byMultiPv.values()).sort((a, b) => a.multipv - b.multipv);
          finish(null, {
            bestMove: bestMove || lines[0]?.pv?.[0] || null,
            lines,
          });
        }
      };

      if (currentMultiPv !== multiPv) {
        sendCommand(sf, `setoption name MultiPV value ${multiPv}`);
        currentMultiPv = multiPv;
      }
      sendCommand(sf, `position fen ${fen}`);
      // Stop at whichever hits first: target depth or speedrun movetime cap
      sendCommand(sf, `go depth ${depth} movetime ${moveTimeMs}`);
    });
  };

  const task = commandQueue.then(run, run);
  commandQueue = task.catch(() => {});
  return task;
}

function getPieceValue(type) {
  return PIECE_VALUES[type] ?? 0;
}

function getMaterialTotal(chess, color) {
  let total = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (sq && sq.color === color) total += getPieceValue(sq.type);
    }
  }
  return total;
}

function isMoveSacrifice(beforeChess, afterChess, move) {
  if (!move || move.piece === 'k') return false;
  const oppColor = move.color === 'w' ? 'b' : 'w';
  const movedValue = getPieceValue(move.piece);
  const capturedValue = move.captured ? getPieceValue(move.captured) : 0;

  // Directly placing a higher-value piece onto a square attacked by the opponent
  // (excluding king captures against defended pieces, which are illegal)
  if (movedValue - capturedValue >= 2) {
    const attackers = afterChess.attackers(move.to, oppColor);
    if (attackers.length > 0) {
      const defenders = afterChess.attackers(move.to, move.color);
      if (defenders.length === 0) return true;

      let minNonKingAttackerValue = 99;
      for (const sq of attackers) {
        const p = afterChess.get(sq);
        if (p && p.type !== 'k') {
          minNonKingAttackerValue = Math.min(minNonKingAttackerValue, getPieceValue(p.type));
        }
      }
      if (minNonKingAttackerValue < movedValue) return true;
    }
  }

  // Or leaving an own piece (worth >= 3) newly hanging after moving another piece
  const board = afterChess.board();
  for (const row of board) {
    for (const piece of row) {
      if (!piece || piece.color !== move.color || piece.square === move.to) continue;
      const val = getPieceValue(piece.type);
      if (val < 3) continue;
      const attackedAfter = afterChess.attackers(piece.square, oppColor);
      if (attackedAfter.length === 0) continue;
      const defendedAfter = afterChess.attackers(piece.square, move.color);
      if (defendedAfter.length > 0) continue;

      const attackedBefore = beforeChess.attackers(piece.square, oppColor);
      const defendedBefore = beforeChess.attackers(piece.square, move.color);
      const wasAlreadyHanging = attackedBefore.length > 0 && defendedBefore.length === 0;
      if (wasAlreadyHanging) continue;

      if (val - capturedValue >= 2) return true;
    }
  }

  return false;
}

function uciMatches(a, b) {
  if (!a || !b) return false;
  const x = String(a).toLowerCase();
  const y = String(b).toLowerCase();
  if (x === y) return true;
  // Treat identical 4-char moves as equal only when neither is a promotion to a different piece
  return x.length === 4 && y.length === 4 && x === y;
}

function moveAccuracyFromWinProbLoss(winProbLoss) {
  const raw = 103.1668 * Math.exp(-0.04354 * Math.max(0, winProbLoss)) - 3.1669;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

function computeAccuracy(moves) {
  if (!Array.isArray(moves) || moves.length === 0) return 0;
  const sum = moves.reduce((acc, m) => acc + (Number(m.accuracy) || 0), 0);
  return Math.round(sum / moves.length);
}

function uciToSan(fen, uci) {
  if (!uci || uci.length < 4) return null;
  try {
    const c = new Chess(fen);
    const m = c.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4] || undefined,
    });
    return m ? m.san : uci;
  } catch {
    return uci;
  }
}

function classifyMove({
  playedMatchesBest,
  matchesExpected,
  isSacrifice,
  isCheck,
  isCheckmate,
  bestEval,
  afterEval,
  pv2Eval,
  cpLoss,
  winProbLoss,
  secondGapCp,
  secondGapWinProb,
}) {
  const bestIsMateForMover = bestEval.type === 'mate' && bestEval.value > 0;
  const afterIsMateForMover = afterEval.type === 'mate' && afterEval.value >= 0;
  const afterIsMateForOpp = afterEval.type === 'mate' && afterEval.value < 0;
  const bestIsMateForOpp = bestEval.type === 'mate' && bestEval.value < 0;
  const missedMateIn1 = bestIsMateForMover && bestEval.value === 1 && !isCheckmate;

  const isTopMove =
    !missedMateIn1 &&
    (isCheckmate || playedMatchesBest || (winProbLoss <= 2.0 && cpLoss <= 15));

  const bestWinProb = cpToWinProb(bestEval.type, bestEval.value);
  const afterWinProb = isCheckmate ? 100 : cpToWinProb(afterEval.type, afterEval.value);

  // 1. Brilliant (!!): Top move with a real material sacrifice
  if (
    !missedMateIn1 &&
    isSacrifice &&
    (isTopMove || (winProbLoss <= 2.5 && cpLoss <= 20)) &&
    (isCheckmate ||
      bestIsMateForMover ||
      !pv2Eval ||
      secondGapWinProb >= 6 ||
      secondGapCp >= 100 ||
      bestWinProb >= 55)
  ) {
    const reason = isCheckmate
      ? 'A brilliant sacrifice delivering checkmate!'
      : bestIsMateForMover
      ? `Brilliant sacrifice forcing mate in ${afterEval.value}!`
      : 'Brilliant material sacrifice keeping a decisive edge.';
    return { ...RATING_META.brilliant, explanation: reason };
  }

  // 2. Great (!): Only strong move (large gap between PV1 and PV2)
  const pv2MissesMate =
    bestIsMateForMover && (!pv2Eval || pv2Eval.type !== 'mate' || pv2Eval.value <= 0);
  if (
    isTopMove &&
    pv2Eval &&
    (secondGapWinProb >= 15 || secondGapCp >= 180 || pv2MissesMate)
  ) {
    const reason = isCheckmate
      ? 'Found the winning checkmate!'
      : pv2MissesMate
      ? 'The only move that forces checkmate.'
      : 'The only strong move — alternatives drop sharply.';
    return { ...RATING_META.great, explanation: reason };
  }

  // 3. Tricky (!?): Sharp, forcing top move posing tough tactical problems
  if (
    !missedMateIn1 &&
    !isCheckmate &&
    (isTopMove || (winProbLoss <= 2.5 && cpLoss <= 25)) &&
    (isCheck ||
      isSacrifice ||
      (pv2Eval && (secondGapWinProb >= 8 || secondGapCp >= 100)))
  ) {
    const reason = isCheck
      ? 'Sharp check that keeps maximum pressure!'
      : 'Tricky move — asks tough tactical questions.';
    return { ...RATING_META.tricky, explanation: reason };
  }

  // 4. Best Move (★)
  if (
    !missedMateIn1 &&
    (isCheckmate ||
      playedMatchesBest ||
      winProbLoss <= 1.0 ||
      cpLoss <= 10 ||
      (matchesExpected && winProbLoss <= 2.5))
  ) {
    const reason = isCheckmate
      ? 'Checkmate!'
      : afterIsMateForMover
      ? `Best move — forces mate in ${afterEval.value}.`
      : 'Top engine choice.';
    return { ...RATING_META.best, explanation: reason };
  }

  // Allowing forced mate when previously not getting mated is always a blunder
  if (afterIsMateForOpp && !bestIsMateForOpp) {
    return {
      ...RATING_META.blunder,
      explanation: `Allows forced mate in ${Math.abs(afterEval.value)}.`,
    };
  }

  // 7. Miss (×): Missed immediate mate in 1, forced mate, or a unique winning tactical shot
  if (missedMateIn1) {
    if (afterIsMateForMover) {
      return {
        ...RATING_META.miss,
        explanation: 'Missed immediate checkmate in 1 — still mates next move.',
      };
    }
    if (afterWinProb < 45) {
      return {
        ...RATING_META.blunder,
        explanation: 'Missed mate in 1 and lost the advantage.',
      };
    }
    return {
      ...RATING_META.miss,
      explanation: 'Missed immediate checkmate in 1!',
    };
  }

  if (bestIsMateForMover && !afterIsMateForMover) {
    if (afterWinProb < 45) {
      return {
        ...RATING_META.blunder,
        explanation: 'Missed a forced mate and lost the advantage.',
      };
    }
    return {
      ...RATING_META.miss,
      explanation: `Missed forced mate in ${bestEval.value}.`,
    };
  }

  if (pv2Eval && secondGapWinProb >= 15 && winProbLoss >= 10 && afterWinProb >= 40) {
    return {
      ...RATING_META.miss,
      explanation: 'Missed a key winning tactical chance.',
    };
  }

  // 5. Excellent (✓)
  if (winProbLoss <= 3.0 && cpLoss <= 30) {
    return {
      ...RATING_META.excellent,
      explanation: 'Very strong move, almost as good as the best.',
    };
  }

  // 6. Good (○)
  if (winProbLoss <= 6.0 && cpLoss <= 65) {
    return {
      ...RATING_META.good,
      explanation: 'Solid move that maintains the position.',
    };
  }

  // 8. Inaccuracy (?!)
  if (winProbLoss <= 12.0 && cpLoss <= 140) {
    return {
      ...RATING_META.inaccuracy,
      explanation: `Inaccurate (~${(cpLoss / 100).toFixed(1)} pawns lost).`,
    };
  }

  // 9. Mistake (?)
  if (winProbLoss <= 22.0 && cpLoss <= 300) {
    return {
      ...RATING_META.mistake,
      explanation: `Mistake — loses about ${(cpLoss / 100).toFixed(1)} pawns of advantage.`,
    };
  }

  if (afterWinProb >= 90 && winProbLoss <= 12) {
    return {
      ...RATING_META.inaccuracy,
      explanation: 'Less accurate, though the position remains winning.',
    };
  }

  // 10. Blunder (??)
  return {
    ...RATING_META.blunder,
    explanation: `Major blunder — loses about ${(cpLoss / 100).toFixed(1)} pawns.`,
  };
}

async function rateMove({
  fen,
  from,
  to,
  promotion = 'q',
  depth = 10,
  beforeMoveTimeMs = DEFAULT_BEFORE_MOVETIME_MS,
  afterMoveTimeMs = DEFAULT_AFTER_MOVETIME_MS,
  expectedUci = null,
}) {
  const startedAt = Date.now();
  const beforeChess = new Chess(fen);
  const moverColor = beforeChess.turn();
  const afterChess = new Chess(fen);

  const piece = beforeChess.get(from);
  const moveOpts = { from, to };
  if (piece && piece.type === 'p' && (to[1] === '8' || to[1] === '1')) {
    moveOpts.promotion = promotion || 'q';
  }

  const move = afterChess.move(moveOpts);
  if (!move) return null;

  const playedUci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
  const afterFen = afterChess.fen();
  const isCheckmate = afterChess.isCheckmate();
  const isCheck = afterChess.inCheck();
  const isDraw = afterChess.isDraw();
  const isSacrifice = isMoveSacrifice(beforeChess, afterChess, move);

  const beforeResult = await evaluatePosition(fen, {
    depth,
    multiPv: 2,
    moveTimeMs: beforeMoveTimeMs,
    timeoutMs: beforeMoveTimeMs + 220,
  });
  const pv1 = beforeResult.lines[0] || { type: 'cp', value: 0, cp: 0, mate: null, pv: [] };
  const pv2 = beforeResult.lines[1] || null;
  const bestMove = beforeResult.bestMove || pv1.pv?.[0] || null;
  const playedMatchesBest = uciMatches(playedUci, bestMove);
  const matchesExpected = expectedUci ? uciMatches(playedUci, expectedUci) : false;

  let afterEval;
  if (isCheckmate) {
    afterEval = { type: 'mate', value: 0, cp: 10000, mate: 0 };
  } else if (isDraw) {
    afterEval = { type: 'cp', value: 0, cp: 0, mate: null };
  } else if (playedMatchesBest) {
    afterEval = { type: pv1.type, value: pv1.value, cp: pv1.cp, mate: pv1.mate };
  } else {
    const afterResult = await evaluatePosition(afterFen, {
      depth: Math.max(8, depth - 1),
      multiPv: 1,
      moveTimeMs: afterMoveTimeMs,
      timeoutMs: afterMoveTimeMs + 200,
    });
    const oppBest = afterResult.lines[0] || { type: 'cp', value: 0, cp: 0, mate: null };
    afterEval = negateEval(oppBest);
  }

  const bestEval = { type: pv1.type, value: pv1.value, cp: pv1.cp, mate: pv1.mate };
  const bestWinProb = cpToWinProb(bestEval.type, bestEval.value);
  const afterWinProb = isCheckmate ? 100 : cpToWinProb(afterEval.type, afterEval.value);
  const winProbLoss = isCheckmate
    ? 0
    : Math.max(0, Number((bestWinProb - afterWinProb).toFixed(1)));
  const cpLoss = isCheckmate ? 0 : Math.max(0, Math.round(bestEval.cp - afterEval.cp));

  const pv2WinProb = pv2 ? cpToWinProb(pv2.type, pv2.value) : null;
  const secondGapCp = pv2 ? Math.max(0, Math.round(bestEval.cp - pv2.cp)) : 0;
  const secondGapWinProb =
    pv2WinProb !== null ? Math.max(0, Number((bestWinProb - pv2WinProb).toFixed(1))) : 0;

  const classification = classifyMove({
    playedMatchesBest,
    matchesExpected,
    isSacrifice,
    isCheck,
    isCheckmate,
    bestEval,
    afterEval,
    pv2Eval: pv2,
    cpLoss,
    winProbLoss,
    secondGapCp,
    secondGapWinProb,
  });

  const whiteFactor = moverColor === 'w' ? 1 : -1;
  const evalBeforeWhite = {
    type: bestEval.type,
    value: bestEval.value === 0 ? 0 : bestEval.value * whiteFactor,
    display: formatScore(bestEval.type, bestEval.value, moverColor),
    winProbWhite: Number((moverColor === 'w' ? bestWinProb : 100 - bestWinProb).toFixed(1)),
  };
  const evalAfterWhite = {
    type: afterEval.type,
    value: afterEval.value === 0 ? 0 : afterEval.value * whiteFactor,
    display: isCheckmate
      ? moverColor === 'w'
        ? '1-0'
        : '0-1'
      : formatScore(afterEval.type, afterEval.value, moverColor),
    winProbWhite: Number((moverColor === 'w' ? afterWinProb : 100 - afterWinProb).toFixed(1)),
  };

  let accuracy = moveAccuracyFromWinProbLoss(winProbLoss);
  if (classification.rating === 'miss' && bestEval.type === 'mate' && bestEval.value === 1 && !isCheckmate) {
    accuracy = Math.min(accuracy, 70);
  }

  return {
    ...classification,
    engine: 'Stockfish 19 Lite',
    depth: pv1.depth || depth,
    evalTimeMs: Date.now() - startedAt,
    playedMove: playedUci,
    playedMoveSan: move.san,
    from: move.from,
    to: move.to,
    isSacrifice,
    isCheckmate,
    bestMove,
    bestMoveSan: uciToSan(fen, bestMove),
    cpLoss,
    winProbLoss,
    accuracy,
    evalBefore: evalBeforeWhite,
    evalAfter: evalAfterWhite,
    materialBefore: getMaterialTotal(beforeChess, moverColor) - getMaterialTotal(beforeChess, moverColor === 'w' ? 'b' : 'w'),
    materialAfter: getMaterialTotal(afterChess, moverColor) - getMaterialTotal(afterChess, moverColor === 'w' ? 'b' : 'w'),
  };
}

function summarizeReview(moves) {
  const counts = {};
  for (const m of moves) {
    counts[m.rating] = (counts[m.rating] || 0) + 1;
  }
  return {
    accuracy: computeAccuracy(moves),
    counts,
    moves,
  };
}

module.exports = {
  ENGINE_FLAVOR,
  RATING_META,
  warmEngine,
  evaluatePosition,
  rateMove,
  summarizeReview,
  computeAccuracy,
  shutdownEngine,
};
