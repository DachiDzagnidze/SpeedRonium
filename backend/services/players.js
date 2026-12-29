// Player accounts: a nickname that belongs to one person, an e-mail address that only they see, and a password.
const crypto = require('node:crypto');
const { query } = require('../db/database.cjs');
const { bestOf, claimOldScores } = require('./leaderboard.js');
const { limit, countUp, countOf } = require('./limits.js');
const { tidy, keyOf, mailKeyOf } = require('./keys.js');
const { nameTrouble, emailTrouble } = require('./names.js');
const { hashPassword, isPassword, passwordTrouble } = require('./passwords.js');
const { serveAccountChanges } = require('./account_changes.js');

const REGIONS = ['Georgia', 'Europe', 'North America', 'Asia', 'South America', 'Africa', 'Oceania'];
const WRONG_PASSWORDS = 10; // for one player, in WRONG_MINUTES
const WRONG_MINUTES = 15;
const COOKIE = 'speedronium_player';
const STAY_DAYS = 365;

/* ---------- Staying logged in ---------- */
// The browser keeps a random token in a cookie that scripts cannot read. The database only has its fingerprint.
const tokenOf = (req) => new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`).exec(req.headers.cookie ?? '')?.[1];
const fingerprint = (token) => crypto.createHash('sha256').update(token).digest('hex');
const cookieFor = (req) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/api' });

async function openSession(req, res, player) {
  const token = crypto.randomBytes(32).toString('base64url');
  await query(`DELETE FROM player_sessions WHERE created_at < now() - interval '${STAY_DAYS} days'`);
  await query('INSERT INTO player_sessions (token_hash, player_id) VALUES ($1, $2)', [fingerprint(token), player.id]);
  res.cookie(COOKIE, token, { ...cookieFor(req), maxAge: STAY_DAYS * 24 * 60 * 60 * 1000 });
}

/** Who is asking: { id, name, email, region, countries, session }, or null for somebody who is not logged in. */
async function playerOf(req) {
  const token = tokenOf(req);
  if (!token) return null;
  const [player] = await query(
    `SELECT p.id, p.name, p.email, p.region, p.countries, s.token_hash AS session FROM player_sessions s JOIN players p ON p.id = s.player_id
     WHERE s.token_hash = $1 AND s.created_at > now() - interval '${STAY_DAYS} days'`,
    [fingerprint(token)],
  );
  return player ?? null;
}

/** What the page of this player may know about them. Nobody else ever gets the e-mail address. */
const ownView = async (player) => player && { name: player.name, email: player.email, region: player.region, best: await bestOf(player.id) };

/* ---------- Routes ---------- */
/**
 * Finds the player with this nickname or e-mail address and this password. Says why in `error` when there is none.
 * Wrong tries are counted for each `door`, so newcomers who want a taken name do not lock its owner out.
 */
async function findPlayer(who, password, door) {
  // No nickname has an @ in it.
  const byMail = who.includes('@');
  const key = byMail ? mailKeyOf(who) : keyOf(who);
  if (countOf(`${door} ${key}`) >= WRONG_PASSWORDS) return { status: 429, error: `Too many wrong passwords. Try again in ${WRONG_MINUTES} minutes.` };
  const [player] = await query(`SELECT * FROM players WHERE ${byMail ? 'email_key' : 'name_key'} = $1`, [key]);
  if (player && await isPassword(password, player.password_hash)) return { player };
  countUp(`${door} ${key}`, WRONG_MINUTES);
  return { status: 401, error: 'Wrong nickname, email or password.' };
}

async function signUp(req, res) {
  const name = tidy(req.body.name);
  const email = tidy(req.body.email);
  const { password, region } = req.body;
  const bad = nameTrouble(name)
    ?? emailTrouble(email)
    ?? passwordTrouble(password, name)
    ?? (REGIONS.includes(region) ? null : 'Pick a region from the list.');
  if (bad) return res.status(400).json({ error: bad });

  const key = keyOf(name);
  let [player] = await query(
    `INSERT INTO players (id, name, name_key, email, email_key, password_hash, region) VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT DO NOTHING RETURNING *`,
    [crypto.randomUUID(), name, key, email, mailKeyOf(email), await hashPassword(password), region],
  );
  if (player) await claimOldScores(player, (other) => keyOf(other) === key);
  else {
    // The same person again, for example because the first answer got lost on the way.
    ({ player } = await findPlayer(name, password, 'wrong at sign-up'));
    if (!player) {
      const [taken] = await query('SELECT id FROM players WHERE name_key = $1', [key]);
      return res.status(409).json({ error: taken ? 'This nickname is taken. Pick another one, or log in if it is yours.' : 'There already is an account with this email. Log in instead.' });
    }
  }
  await openSession(req, res, player);
  res.status(201).json({ player: await ownView(player) });
}

async function logIn(req, res) {
  const { name, password } = req.body;
  if (typeof name !== 'string' || typeof password !== 'string' || !name.trim() || !password || name.length > 254) {
    return res.status(400).json({ error: 'Enter your nickname or email, and your password.' });
  }
  const found = await findPlayer(name, password, 'wrong at login');
  if (!found.player) return res.status(found.status).json({ error: found.error });
  await openSession(req, res, found.player);
  res.json({ player: await ownView(found.player) });
}

async function logOut(req, res) {
  const token = tokenOf(req);
  if (token) await query('DELETE FROM player_sessions WHERE token_hash = $1', [fingerprint(token)]);
  res.clearCookie(COOKIE, cookieFor(req));
  res.json({ player: null });
}

function servePlayers(app) {
  app.get('/api/player', async (req, res) => res.json({ player: await ownView(await playerOf(req)) }));
  app.post('/api/player/new', limit('new player', 60, 60), signUp);
  app.post('/api/player/login', limit('login', 60, 10), logIn);
  app.post('/api/player/logout', logOut);
  serveAccountChanges(app, { playerOf, ownView, regions: REGIONS });
}

module.exports = { servePlayers, playerOf, ownView, REGIONS };
