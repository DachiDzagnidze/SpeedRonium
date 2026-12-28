const fs = require('node:fs');
const path = require('node:path');
const { Chess } = require('chess.js');

const OUTPUT_PATH = path.join(__dirname, '..', 'data', 'chess_puzzles.json');

const ENDPOINTS = [
  'https://lichess.org/api/puzzle/batch/mateIn1?nb=50',
  'https://lichess.org/api/puzzle/batch/mateIn2?nb=50',
  'https://lichess.org/api/puzzle/batch/mix?nb=50',
];

function formatTheme(themes) {
  if (!Array.isArray(themes) || themes.length === 0) return 'Tactics';
  return themes
    .slice(0, 3)
    .map((t) =>
      String(t)
        .replace(/([A-Z0-9])/g, ' $1')
        .replace(/^./, (c) => c.toUpperCase())
        .trim()
    )
    .join(' • ');
}

function isOpponentInCheck(fen) {
  const parts = String(fen || '').split(' ');
  if (parts.length < 4) return true;
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  try {
    const flipped = new Chess(parts.join(' '));
    return flipped.inCheck();
  } catch {
    return true;
  }
}

async function fetchLichessPuzzles({ saveToFile = true } = {}) {
  const seen = new Set();
  const puzzles = [];

  for (const url of ENDPOINTS) {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ChronoTrivia/1.0 (https://localhost)',
      },
    });
    if (!res.ok) {
      console.warn(`Lichess fetch failed (${url}): HTTP ${res.status}`);
      continue;
    }
    const data = await res.json();
    for (const item of data.puzzles || []) {
      const p = item.puzzle;
      const g = item.game;
      if (!p || !g || !p.id || !g.pgn || !Array.isArray(p.solution) || p.solution.length === 0) {
        continue;
      }
      if (seen.has(p.id)) continue;
      await new Promise((resolve) => setImmediate(resolve)); // players who are waiting go first

      try {
        const game = new Chess();
        game.loadPgn(g.pgn);
        const history = game.history({ verbose: true });
        if (history.length < 2) continue;

        const pre = new Chess();
        for (let i = 0; i < history.length - 1; i++) {
          pre.move(history[i].san);
        }
        const setupMoveObj = history[history.length - 1];
        const setupMove =
          setupMoveObj.from + setupMoveObj.to + (setupMoveObj.promotion || '');
        const preFen = pre.fen();

        // Strictly verify setupMove & full solution + opponentReplies legality
        const check = new Chess(preFen);
        const playedSetup = check.move({
          from: setupMove.slice(0, 2),
          to: setupMove.slice(2, 4),
          promotion: setupMove[4] || undefined,
        });
        if (!playedSetup) continue;

        // Impossible for opponent king to be in check on player's turn
        if (isOpponentInCheck(check.fen())) continue;

        const solution = [];
        const opponentReplies = [];
        for (let i = 0; i < p.solution.length; i += 2) {
          const mv = p.solution[i];
          const played = check.move({
            from: mv.slice(0, 2),
            to: mv.slice(2, 4),
            promotion: mv[4] || undefined,
          });
          if (!played) throw new Error('Illegal solution move');
          solution.push(mv);

          if (i + 1 < p.solution.length) {
            const rep = p.solution[i + 1];
            const rPlayed = check.move({
              from: rep.slice(0, 2),
              to: rep.slice(2, 4),
              promotion: rep[4] || undefined,
            });
            if (!rPlayed) throw new Error('Illegal reply move');
            opponentReplies.push(rep);
          }
        }

        const themes = Array.isArray(p.themes) ? p.themes : [];
        const isMate = themes.some((t) => /mate/i.test(t)) || check.isCheckmate();
        if (themes.some((t) => /mateIn[12]/i.test(t)) && !check.isCheckmate()) {
          continue;
        }

        seen.add(p.id);
        puzzles.push({
          id: `lc-${p.id}`,
          title: `Lichess #${p.id}`,
          theme: formatTheme(themes),
          rating: Number(p.rating) || 1200,
          fen: preFen,
          setupMove,
          solution,
          opponentReplies,
          isMate,
        });
      } catch {
        // skip any malformed puzzle
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  if (saveToFile && puzzles.length > 0) {
    fs.writeFileSync(OUTPUT_PATH, JSON.stringify(puzzles, null, 2), 'utf8');
  }

  return puzzles;
}

module.exports = { fetchLichessPuzzles, isOpponentInCheck };

if (require.main === module) {
  fetchLichessPuzzles({ saveToFile: true })
    .then((puzzles) => {
      const mates = puzzles.filter((x) => x.isMate).length;
      console.log(
        `Saved ${puzzles.length} strictly verified real Lichess puzzles (${mates} mates, ${puzzles.length - mates} tactics) to ${OUTPUT_PATH}`
      );
    })
    .catch((err) => {
      console.error('Failed to fetch Lichess puzzles:', err);
      process.exitCode = 1;
    });
}
