// Finds bad words in nicknames. The words themselves are in data/blocked_words.txt.
const fs = require('node:fs');
const path = require('node:path');
const { keyOf } = require('./keys.js');

const LIST = path.join(__dirname, '..', 'data', 'blocked_words.txt');
const DIGITS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g' };

const lettersOnly = (text) => text.replace(/[^\p{L}]/gu, '');
const asLetters = (text) => text.replace(/\d/g, (d) => DIGITS[d] ?? '');
const squeeze = (text, most) => text.replace(new RegExp(`(.)\\1{${most},}`, 'gu'), '$1'.repeat(most));

const words = { inside: [], alone: new Set(), fine: [] };
for (const line of fs.readFileSync(LIST, 'utf8').split(/\r?\n/)) {
  const entry = line.trim();
  if (!entry || entry.startsWith('#')) continue;
  const word = lettersOnly(keyOf(entry));
  if (entry.startsWith('=')) words.alone.add(word);
  else (entry.startsWith('+') ? words.fine : words.inside).push(word);
}

/** One name in all the ways somebody could mean it: numbers left out or read as letters, repeated letters taken away. */
function readings(text) {
  const plain = [lettersOnly(text), lettersOnly(asLetters(text))];
  return new Set(plain.flatMap((t) => [t, squeeze(t, 2), squeeze(t, 1)]));
}

/** True when a nickname has a bad word in it. */
function isRude(name) {
  // BadWord, bad_word and bad.word are two words. B.A.D is one.
  const parts = name.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').split(/[ _.-]+/).map(keyOf);
  if ([...parts, keyOf(name)].some((part) => [...readings(part)].some((reading) => words.alone.has(reading)))) return true;
  return [...readings(keyOf(name))].some((reading) => {
    const rest = words.fine.reduce((text, fine) => text.replaceAll(fine, ' '), reading);
    return words.inside.some((word) => rest.includes(word));
  });
}

module.exports = { isRude };
