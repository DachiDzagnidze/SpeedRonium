import { useEffect, useMemo } from 'react';
import { Chess } from 'chess.js';
import ChessPiece from '../games/chess/ChessPiece';
import { EventCard } from '../games/wikitrivia/EventCard';
import { formatYear } from '../games/wikitrivia/cards';
import PixelMap from '../games/globle/PixelMap';
import { cultureOf } from '../games/globle/culture';
import { eraForYear } from '../scene/worlds';
import { setStage } from '../effects/fx';
import { GAME_META } from '../utils/scoring';
import PixelIcon from './ui/PixelIcon';
import Postcard from './ui/Postcard';
import { NextButton, Rank } from './ui/ui';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ---------- The answer, one way of showing it per game ---------- */
// `shape`: 'wide' puts the art below the label, 'slim' keeps it beside the text even on a phone.
function Answer({ art, label, big, note, shape }) {
  return (
    <div className={`timeup__answer ${shape ? `timeup__answer--${shape}` : ''}`}>
      {art}
      <div>
        <p>{label}</p>
        {big && <h2>{big}</h2>}
        {note && <p className="timeup__note">{note}</p>}
      </div>
    </div>
  );
}

// The word in tiles. Letters the player had already worked out are lit.
function WordAnswer({ answer, recap: { guesses } }) {
  const states = [...answer].map((ch, i) => {
    if (guesses.some((g) => g.result[i] === 'correct')) return 'correct';
    return guesses.some((g) => [...g.word].some((c, k) => c === ch && g.result[k] === 'present')) ? 'present' : 'missed';
  });
  const known = states.filter((s) => s !== 'missed').length;
  return (
    <Answer
      shape="wide"
      label="The word was"
      art={(
        <div className="tiles" role="img" aria-label={answer}>
          {[...answer].map((ch, i) => <span key={i} className={`tiles__${states[i]}`} style={{ '--i': i }}>{ch}</span>)}
        </div>
      )}
      note={guesses.length === 0
        ? 'No guess made it to the stone.'
        : `You had ${known} of ${answer.length} letters after ${plural(guesses.length, 'try', 'tries')}.`}
    />
  );
}

function CountryAnswer({ answer, recap: { guesses, colorOf } }) {
  const best = [...guesses].sort((a, b) => a.distanceKm - b.distanceKm)[0];
  const marks = useMemo(() => [{ country: answer, won: true, closeness: 1 }, ...guesses], [answer, guesses]);
  const known = cultureOf(answer.id)?.known;
  return (
    <Answer
      art={<div className="timeup__map"><PixelMap guesses={marks} colorOf={colorOf} mark={answer} /></div>}
      label="It was hiding in"
      big={answer.name}
      note={best ? `Your closest guess, ${best.country.name}, was ${best.distanceKm.toLocaleString()} km away.` : known && `Known for ${known}.`}
    />
  );
}

// Plays the solution from the position the player was stuck in: the board after the first move, and the moves after that.
function playOut(fen, { solution, replies = [] }, step) {
  const game = new Chess(fen);
  const play = (uci) => game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
  const from = solution[step] ? step : 0;
  const after = [];
  let move = null;
  let board = game.board();
  try {
    move = play(solution[from]);
    board = game.board();
    for (let i = from; i < solution.length; i++) {
      if (i > from) after.push(play(solution[i]).san);
      if (replies[i] && solution[i + 1]) after.push(play(replies[i]).san);
    }
  } catch { /* the position does not fit the solution: what was found so far still helps */ }
  return { board, move, after, uci: solution[from] };
}

function MoveAnswer({ answer, recap: { fen, step, solved, total, flip } }) {
  const { board, move, after, uci } = useMemo(() => playOut(fen, answer, step), [answer, fen, step]);
  const rows = flip ? board.map((r) => [...r].reverse()).reverse() : board;
  return (
    <Answer
      shape="slim"
      art={(
        <div className="miniboard" aria-hidden="true">
          {rows.flatMap((row, y) => row.map((piece, x) => {
            const name = `${'abcdefgh'[flip ? 7 - x : x]}${flip ? y + 1 : 8 - y}`;
            const lit = move && (move.from === name || move.to === name);
            return (
              <span key={name} className={`${(x + y) % 2 ? 'is-dark' : ''} ${lit ? 'is-lit' : ''}`}>
                {piece && <ChessPiece type={piece.type} color={piece.color} isMoving={move?.to === name} />}
              </span>
            );
          }))}
        </div>
      )}
      label="The move was"
      big={move?.san ?? uci}
      note={`${after.length ? `Then ${after.join(', ')}. ` : ''}You solved ${solved} of ${total} puzzles.`}
    />
  );
}

function YearAnswer({ answer, recap: { event, answered, total } }) {
  const { year } = answer;
  const era = eraForYear(year);
  useEffect(() => setStage({ year }), [year]); // the landscape travels there too
  return (
    <Answer
      art={<div className="timeup__postcard"><Postcard world={era.id} px={2} /><span>{era.name}</span></div>}
      label={event.title}
      big={year}
      note={`You answered ${answered} of ${total} questions.`}
    />
  );
}

function CardAnswer({ answer, recap: { card, total } }) {
  return (
    <Answer
      shape="slim"
      art={<EventCard card={{ ...answer, tone: card.tone }} />}
      label="This card belonged in"
      big={formatYear(answer.year)}
      note={`None of the ${total} cards reached the timeline.`}
    />
  );
}

const SHOW = { wordle: WordAnswer, globle: CountryAnswer, chess: MoveAnswer, eraly: YearAnswer, wikitrivia: CardAnswer };

/**
 * What the answer was and what the game cost, after the clock won or the player skipped.
 * `found` comes from useAnswer. `sorry` stands there when there is no answer to show. The way on appears once it is `ready`.
 */
export default function AnswerPanel({ entry, recap, found, sorry, nextName, onDone, ready = true, stamp, wait = 300, className = '' }) {
  const { gameId } = entry;
  const { answer, missing } = found;
  const Show = SHOW[gameId];
  return (
    <div className={`panel timeup__panel ${className}`}>
      <div className="timeup__body">
        {answer ? <Show answer={answer} recap={recap} /> : (
          <p className="timeup__wait" role="status">{missing ? sorry : 'Looking up the answer…'}</p>
        )}
        <div className="timeup__cost">
          <span><PixelIcon name={gameId} size={24} /> {GAME_META[gameId].name}</span>
          <strong>−{entry.timePenalty}</strong>
          <span className="timeup__stamp" ref={stamp} style={{ '--wait': `${wait}ms` }}><Rank rank={entry.rank} /></span>
        </div>
      </div>
      {answer?.later?.length > 0 && (
        <div className="timeup__later">
          <h3>Still to come</h3>
          <ul>{answer.later.map((it) => <li key={it.id}><b>{formatYear(it.year)}</b> {it.title}</li>)}</ul>
        </div>
      )}
      <div className="timeup__go">
        {ready && <NextButton onClick={onDone}>{nextName ? `Next: ${nextName}` : 'See your score'}</NextButton>}
      </div>
    </div>
  );
}
