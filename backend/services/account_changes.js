// What players can change about their own account. The nickname stays for ever. Email, password and deleting ask for the password again.
const { query } = require('../db/database.cjs');
const { limit, countUp, countOf } = require('./limits.js');
const { tidy, mailKeyOf } = require('./keys.js');
const { emailTrouble } = require('./names.js');
const { hashPassword, isPassword, passwordTrouble } = require('./passwords.js');

const WRONG_PASSWORDS = 10; // in WRONG_MINUTES
const WRONG_MINUTES = 15;

/** Stops a change and tells the player why. */
class Refusal extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const refuse = (status, message) => { throw new Refusal(status, message); };
const check = (trouble) => trouble && refuse(400, trouble);

const isTaken = (err) => err.code === '23505'; // Postgres: somebody else already has this one

async function checkPassword(player, password) {
  const key = `wrong at change ${player.id}`;
  if (countOf(key) >= WRONG_PASSWORDS) refuse(429, `Too many wrong passwords. Try again in ${WRONG_MINUTES} minutes.`);
  const [row] = await query('SELECT password_hash FROM players WHERE id = $1', [player.id]);
  if (row && await isPassword(password, row.password_hash)) return;
  countUp(key, WRONG_MINUTES);
  refuse(403, 'This is not your current password.');
}

const changeRegion = (regions) => async (player, { region }) => {
  if (!regions.includes(region)) refuse(400, 'Pick a region from the list.');
  await query(
    `WITH moved AS (UPDATE players SET region = $2 WHERE id = $1 RETURNING id)
     UPDATE leaderboard SET region = $2 WHERE player_id IN (SELECT id FROM moved)`,
    [player.id, region],
  );
};

async function changeEmail(player, body) {
  const email = tidy(body.email);
  check(emailTrouble(email));
  await checkPassword(player, body.password);
  try {
    await query('UPDATE players SET email = $2, email_key = $3 WHERE id = $1', [player.id, email, mailKeyOf(email)]);
  } catch (err) {
    if (isTaken(err)) refuse(409, 'There already is an account with this email.');
    throw err;
  }
}

const leaveOtherDevices = (player) => query('DELETE FROM player_sessions WHERE player_id = $1 AND token_hash <> $2', [player.id, player.session]);

async function changePassword(player, { password, newPassword }) {
  check(passwordTrouble(newPassword, player.name));
  await checkPassword(player, password);
  await query('UPDATE players SET password_hash = $2 WHERE id = $1', [player.id, await hashPassword(newPassword)]);
  // Whoever knew the old password is out.
  await leaveOtherDevices(player);
}

/** Their logins and their row on the leaderboard go with it. */
async function deleteAccount(player, { password }) {
  await checkPassword(player, password);
  await query('DELETE FROM players WHERE id = $1', [player.id]);
}

function serveAccountChanges(app, { playerOf, ownView, regions }) {
  const change = (what, action) => app.post(`/api/player/${what}`, limit('account change', 60, 60), async (req, res) => {
    const player = await playerOf(req);
    if (!player) return res.status(401).json({ error: 'You are logged out. Log in again.' });
    try {
      await action(player, req.body);
    } catch (err) {
      if (err instanceof Refusal) return res.status(err.status).json({ error: err.message });
      throw err;
    }
    res.json({ player: await ownView(await playerOf(req)) });
  });
  change('region', changeRegion(regions));
  change('email', changeEmail);
  change('password', changePassword);
  change('leave-others', leaveOtherDevices);
  change('delete', deleteAccount);
}

module.exports = { serveAccountChanges };
