// Passwords are only saved scrambled. That cannot be turned back into the password.
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const { keyOf } = require('./keys.js');

const SHORTEST = 6;
const LONGEST = 100;

const scrypt = promisify(crypto.scrypt);
const scramble = (password, salt) => scrypt(password.normalize('NFKC'), salt, 32, { N: 16384, r: 8, p: 5 });

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString('base64url')}.${(await scramble(password, salt)).toString('base64url')}`;
}

async function isPassword(password, saved) {
  if (typeof password !== 'string' || password.length > LONGEST) return false;
  const [salt, hash] = saved.split('.').map((part) => Buffer.from(part, 'base64url'));
  return crypto.timingSafeEqual(await scramble(password, salt), hash);
}

/** What is wrong with a new password, in words for the player, or null. */
function passwordTrouble(password, name) {
  if (typeof password !== 'string' || password.length < SHORTEST) return `A password needs at least ${SHORTEST} characters.`;
  if (password.length > LONGEST) return `A password has at most ${LONGEST} characters.`;
  if (keyOf(password) === keyOf(name)) return 'Your password cannot be your nickname.';
  return null;
}

module.exports = { hashPassword, isPassword, passwordTrouble };
