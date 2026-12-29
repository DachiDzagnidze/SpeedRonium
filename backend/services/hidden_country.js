// Picks the country that a player has to find in Globle.
const { query } = require('../db/database.cjs');

const REST_CONTINENTS = 2; // the continents of a player's last runs, which take a break
const REST_COUNTRIES = 40; // the countries of their last runs, which do too

/** One of the keys, each as likely as its weight says. */
function draw(weights) {
  let left = Math.random() * weights.reduce((sum, [, weight]) => sum + weight, 0);
  return (weights.find(([, weight]) => (left -= weight) < 0) ?? weights.at(-1))[0];
}

/**
 * First a continent, then a country of it. Drawing from all countries at once would hide more than one in four
 * in Africa, which has the most. The root of their number still gives a continent with many countries more turns.
 * `last` has the ids of the player's last hidden countries, the newest at the end.
 */
function pickCountry(countries, last = []) {
  const resting = last.slice(-REST_CONTINENTS).map((id) => countries.find((c) => c.id === id)?.region);
  const on = (continent) => countries.filter((c) => c.region === continent);
  const continents = [...new Set(countries.map((c) => c.region))].filter((name) => !resting.includes(name));
  const all = on(draw(continents.map((name) => [name, Math.sqrt(on(name).length)])));
  const fresh = all.filter((c) => !last.includes(c.id));
  const from = fresh.length ? fresh : all;
  return from[Math.floor(Math.random() * from.length)];
}

/** Picks a country for this player and remembers it for their next runs. */
async function hideCountry(countries, player) {
  const country = pickCountry(countries, player.countries);
  await query('UPDATE players SET countries = $2 WHERE id = $1', [player.id, [...player.countries, country.id].slice(-REST_COUNTRIES)]);
  return country;
}

module.exports = { pickCountry, hideCountry };
