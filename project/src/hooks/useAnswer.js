import { useEffect, useState } from 'react';
import { api } from '../utils/api';

// Asks the server for the answer the player did not find. From then on the game cannot bring points any more.
// Eraly adds the questions that were still to come: `later`, as [{ id, title, year }].
const ASK = {
  wordle: async (runId) => (await api('/api/wordle/reveal', { runId })).target,
  globle: async (runId) => (await api('/api/globle/reveal', { runId })).target,
  chess: (runId, { puzzleIndex }) => api('/api/chess/reveal', { runId, puzzleIndex }),
  eraly: async (runId, { event, later }) => {
    const yearOf = async ({ id }) => (await api('/api/eraly/guess', { runId, eventId: id, year: null, timedOut: true })).actualYear;
    const [year, ...years] = await Promise.all([event, ...later].map(yearOf));
    return { year, later: later.map(({ id, title }, i) => ({ id, title, year: years[i] })) };
  },
  wikitrivia: async (runId, { card }) => (await api('/api/wikitrivia/reveal', { runId })).cases.find((c) => c.id === card.id),
};

/** The answer to a game that was not finished: { answer, missing }. `recap` is what the player had so far. */
export function useAnswer(gameId, recap, runId) {
  const [answer, setAnswer] = useState(null);
  const [missing, setMissing] = useState(!recap);
  useEffect(() => {
    if (!recap) return undefined;
    let gone = false;
    ASK[gameId](runId, recap)
      .then((found) => !gone && (found ? setAnswer(found) : setMissing(true)))
      .catch(() => !gone && setMissing(true));
    return () => { gone = true; };
  }, [gameId, recap, runId]);
  return { answer, missing };
}
