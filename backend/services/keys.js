// When two names or two addresses count as the same one.

// Cyrillic and Greek letters that look like a Latin one.
const TWINS = new Map([...'авсԁеһіјкмнорԛѕтуԝхαβεζηικμνορτυχ'].map((c, i) => [c, 'abcdehijkmhopqstywxabezhikmnoptyx'[i]]));

/** The name as it will be shown, without double or outer spaces. */
const tidy = (raw) => String(raw ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();

/** Two names with the same key are the same name: Nika, NIKA, Níka, and Nika with a Cyrillic a. */
const keyOf = (name) => [...tidy(name).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')].map((c) => TWINS.get(c) ?? c).join('');

/** Two addresses with the same key reach the same mailbox. Gmail ignores dots, and most ignore what follows a plus. */
function mailKeyOf(email) {
  const [box, host] = tidy(email).toLowerCase().split('@');
  const name = box.split('+')[0] || box;
  return /^(gmail|googlemail)\.com$/.test(host) ? `${name.replaceAll('.', '')}@gmail.com` : `${name}@${host}`;
}

module.exports = { tidy, keyOf, mailKeyOf };
