// Every game talks to the server through here.
const PAUSES = [250, 500, 1000, 1500, 2500]; // ms between tries while the server is away, e.g. restarting
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const listeners = new Set();
const tell = (state) => listeners.forEach((cb) => cb(state));
let waiting = 0;

/** Calls back with 'waiting' when the server stops answering, 'back' when it returns, 'lost' when it no longer knows the run. */
export function onServer(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

async function ask(path, body) {
  try {
    const res = await fetch(path, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { ok: res.ok, status: res.status, data: await res.json() };
  } catch {
    return null; // nobody there: no connection, or the empty page the dev server sends in its place
  }
}

/**
 * What went wrong, for the error page: 'offline' without internet, 'away' when the server does not answer,
 * 'fault' when it answers with a failure of its own. Anything else is about the request and has no kind, only a status.
 */
const trouble = (message, kind, status) => Object.assign(new Error(message), { kind, status });

/** One quick look whether the server is there and ready for a run. */
export async function serverIsUp() {
  const answer = await ask('/api/health');
  return Boolean(answer?.ok && answer.data.ok);
}

/** Gets `path`, or posts `body` to it. Throws an Error with a message for the player when that fails. */
export async function api(path, body) {
  let answer = await ask(path, body);
  if (!answer) {
    if (waiting++ === 0) tell('waiting');
    for (const pause of PAUSES) {
      await wait(pause);
      answer = await ask(path, body);
      if (answer) break;
    }
    if (--waiting === 0) tell('back');
  }
  if (!answer) throw trouble('The game server is not answering. Is the backend running?', navigator.onLine ? 'away' : 'offline');
  if (!answer.ok) {
    if (answer.data.error === 'Run not found') tell('lost');
    throw trouble(answer.data.error || 'Something went wrong on the server', answer.status >= 500 ? 'fault' : undefined, answer.status);
  }
  return answer.data;
}
