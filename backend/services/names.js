// What a player may be called, and what an e-mail address looks like. Both say what is wrong in words for the player, or give null.
const { isRude } = require('./rude_words.js');

const SHORTEST = 2;
const LONGEST = 20;

function nameTrouble(name) {
  const length = [...name].length;
  if (length < SHORTEST || length > LONGEST) return `A nickname has ${SHORTEST} to ${LONGEST} characters.`;
  if (!/^[\p{L}\p{M}\p{N} _.-]+$/u.test(name) || /\p{DI}|\p{M}{3}/u.test(name)) return 'A nickname can only have letters, numbers, spaces, dots, dashes and underscores.';
  if (!/[\p{L}\p{N}]/u.test(name)) return 'A nickname needs a letter or a number.';
  if (isRude(name)) return 'This nickname has a bad word in it. Pick another one.';
  return null;
}

const emailTrouble = (email) => (email.length <= 254 && /^[^\s@,;:<>()"\\]+@[^\s@,;:<>()"\\.]+(\.[^\s@,;:<>()"\\.]+)*\.[\p{L}]{2,}$/u.test(email) && !/\p{C}/u.test(email) ? null : 'This is not a complete email address.');

module.exports = { nameTrouble, emailTrouble };
