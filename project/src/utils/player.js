// Who is logged in. The server knows it by a cookie, so it stays that way until they log out.
import { useSyncExternalStore } from 'react';
import { api } from './api';
import { saveSettings } from './settings';

let player; // undefined until the server has said it, null for nobody, or { name, email, region, best: { score, timeSec, rank, place } | null }
const listeners = new Set();

function become(next) {
  player = next;
  listeners.forEach((cb) => cb());
  return next;
}

/** The server says that nobody is logged in any more. */
export const forgetPlayer = () => become(null);

/** Asks the server who this is. */
export const loadPlayer = () => api('/api/player').then((data) => become(data.player), () => become(null));

// For the next time on this device
const remember = (who) => saveSettings({ member: true, name: who.name, region: who.region });

async function enter(path, body) {
  const next = become((await api(path, body)).player);
  remember(next);
  return next;
}

export const signUp = (name, email, password, region) => enter('/api/player/new', { name, email, password, region });
export const logIn = (name, password) => enter('/api/player/login', { name, password });

export async function logOut() {
  await api('/api/player/logout', {});
  become(null);
}

/** Changes the 'name', 'region', 'email' or 'password', logs out other devices with 'leave-others', or ends the account with 'delete'. */
export async function changeAccount(what, body = {}) {
  try {
    const next = become((await api(`/api/player/${what}`, body)).player);
    if (next) remember(next);
    else saveSettings({ member: false, name: '' });
  } catch (err) {
    if (err.status === 401) become(null);
    throw err;
  }
}

/** Saves a finished run and gives { score, timeSec } as the server counted them. */
export async function saveScore(run) {
  try {
    const data = await api('/api/leaderboard', run);
    become(data.player);
    return data.saved;
  } catch (err) {
    if (err.status === 401) become(null); // logged out in the meantime, so the page offers to log in again
    throw err;
  }
}

export const usePlayer = () => useSyncExternalStore(
  (cb) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  () => player,
);
