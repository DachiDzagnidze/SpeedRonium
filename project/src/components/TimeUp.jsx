import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import ChessPiece from '../games/chess/ChessPiece';
import { EventCard } from '../games/wikitrivia/EventCard';
import { formatYear } from '../games/wikitrivia/cards';
import PixelIcon from './ui/PixelIcon';
import PixelMap from '../games/globle/PixelMap';
import Postcard from './ui/Postcard';
import Wreck from './ui/Wreck';
import { NextButton, Rank } from './ui/ui';
import { BREAKS } from '../scene/wreckage';
import { burstFrom } from '../effects/front';
import { cultureOf } from '../games/globle/culture';
import { eraForYear } from '../scene/worlds';
import { usePerch } from '../hooks/usePerch';
import { fx, reducedMotion, setStage } from '../effects/fx';
import { api } from '../utils/api';
import { GAME_META } from '../utils/scoring';

const WATCH = 1450; // ms after the clock breaks that belong to the world falling apart, before the panel comes in
const STAMP = 620; // ms after the panel until the rank is stamped
const READY = 900; // and until the way on appears, so a key pressed in the heat of the game does not skip this
const GROANS = {
  wordle: ['The forest!', 'All my words!', 'It was so quiet here…'],
  globle: ['THE EARTH!', 'Where do I live now?', 'We only had one!'],
  chess: ['My kingdom!', 'The board! It’s gone!', 'Even the king fell…'],
  eraly: ['History is over!', 'Wrong time to be here!', 'This was not in the books!'],
  wikitrivia: ['Not the dinosaur!', 'My museum!', 'I just dusted that!'],
};

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Asks the server for the answer the player ran out of time for.
const ASK = {
  wordle: async (runId) => (await api('/api/wordle/reveal', { runId })).target,
  globle: async (runId) => (await api('/api/globle/reveal', { runId })).target,
  chess: async (runId, { puzzleIndex }) => (await api('/api/chess/reveal', { runId, puzzleIndex })).solution,
  eraly: async (runId, { event }) => (await api('/api/eraly/guess', { runId, eventId: event.id, year: null, timedOut: true })).actualYear,
  wikitrivia: async (runId, { card }) => (await api('/api/wikitrivia/reveal', { runId })).cases.find((c) => c.id === card.id),
};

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

// The position the player was stuck in, with the move they were looking for already played.
function MoveAnswer({ answer, recap: { fen, step, solved, total, flip } }) {
  const uci = answer[step] || answer[0];
  const { board, move } = useMemo(() => {
    const game = new Chess(fen);
    try {
      const played = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
      return { board: game.board(), move: played };
    } catch {
      return { board: game.board(), move: null };
    }
  }, [fen, uci]);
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
      note={`You solved ${solved} of ${total} puzzles.`}
    />
  );
}

function YearAnswer({ answer, recap: { event, answered, total } }) {
  const era = eraForYear(answer);
  useEffect(() => setStage({ year: answer }), [answer]); // the landscape travels there too
  return (
    <Answer
      art={<div className="timeup__postcard"><Postcard world={era.id} px={2} /><span>{era.name}</span></div>}
      label={event.title}
      big={answer}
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
 * The clock ran out on a whole game: it rings, breaks, and the world behind it falls apart (scene/doom.js).
 * Then it shows what the answer was and what the game cost.
 * Nothing moves on by itself here. The run's clock is stopped, so there is time to read.
 */
export default function TimeUp({ entry, recap, runId, nextName, onDone }) {
  const { gameId } = entry;
  const [act, setAct] = useState(() => (reducedMotion() ? 3 : 0)); // 0 ringing, 1 broken, 2 with the panel, 3 ready to go on
  const [answer, setAnswer] = useState(null);
  const [missing, setMissing] = useState(!recap);
  const spot = useRef(null);
  const title = useRef(null);
  const stamp = useRef(null);

  useEffect(() => {
    if (!recap) return undefined;
    let gone = false;
    ASK[gameId](runId, recap)
      .then((found) => !gone && (found ? setAnswer(found) : setMissing(true)))
      .catch(() => !gone && setMissing(true));
    return () => { gone = true; };
  }, [gameId, recap, runId]);

  useEffect(() => {
    if (reducedMotion()) return undefined;
    const lines = GROANS[gameId];
    const down = BREAKS * 1000 + WATCH;
    const timers = [
      setTimeout(() => setAct(1), BREAKS * 1000),
      setTimeout(() => fx('say', { say: lines[Math.floor(Math.random() * lines.length)] }), BREAKS * 1000 + 700),
      setTimeout(() => setAct(2), down),
      setTimeout(() => burstFrom(stamp.current, { colors: ['#ff6259', '#fdf3dc', '#ffcf3f'], count: 30, spots: 4, speed: 60, lift: 20 }), down + STAMP + 180),
      setTimeout(() => setAct(3), down + READY),
    ];
    return () => timers.forEach(clearTimeout);
  }, [gameId]);

  // Once the panel is down the hero climbs onto it, if there is room beside the words.
  usePerch(spot, () => {
    const box = spot.current.getBoundingClientRect();
    const room = title.current.firstElementChild.getBoundingClientRect().left - box.left;
    return act > 1 && room > 100 ? { x: box.left + Math.max(62, room / 2), y: box.top + 6, talk: 'up' } : null;
  }, act);

  const Show = SHOW[gameId];
  return (
    <section className={`timeup ${act > 0 ? 'timeup--broken' : ''}`}>
      <div className="timeup__shade" aria-hidden="true" />
      <h1 className="timeup__title" aria-label="Time’s up!" ref={title}>
        <Word text="Time’s" from={0} />
        <Wreck kind="clock" className="timeup__clock" />
        <Word text="up!" from={6} />
      </h1>

      <div className="timeup__spot" ref={spot}>
        {act > 1 && (
          <div className="panel result--lost timeup__panel">
            <div className="timeup__body">
              {answer ? <Show answer={answer} recap={recap} /> : (
                <p className="timeup__wait" role="status">{missing ? 'The clock won this round. Shake it off!' : 'Looking up the answer…'}</p>
              )}
              <div className="timeup__cost">
                <span><PixelIcon name={gameId} size={24} /> {GAME_META[gameId].name}</span>
                <strong>−{entry.timePenalty}</strong>
                <span className="timeup__stamp" ref={stamp} style={{ '--wait': `${STAMP}ms` }}><Rank rank={entry.rank} /></span>
              </div>
            </div>
            <div className="timeup__go">
              {act > 2 && <NextButton onClick={onDone}>{nextName ? `Next: ${nextName}` : 'See your score'}</NextButton>}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// How far each letter falls out of line when the clock breaks, in pixels and degrees.
const SLUMP = [[10, -7], [-4, 4], [14, -3], [2, 6], [18, 9], [6, -5], [12, 6], [-2, -8], [16, 10]];

function Word({ text, from }) {
  return (
    <span className="timeup__word" aria-hidden="true">
      {[...text].map((ch, i) => (
        <span key={i} style={{ '--i': from + i, '--fall': `${SLUMP[from + i][0]}px`, '--turn': `${SLUMP[from + i][1]}deg` }}><i>{ch}</i></span>
      ))}
    </span>
  );
}
