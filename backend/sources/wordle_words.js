const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');

const OUTPUT_PATH = path.join(__dirname, '..', 'data', 'wordle_words.json');

const WORD_SOURCES = [
  'https://raw.githubusercontent.com/tabatkins/wordle-list/main/words',
  'https://raw.githubusercontent.com/dwyl/english-words/master/words_alpha.txt',
  'https://raw.githubusercontent.com/charlesreid1/five-letter-words/master/sgb-words.txt',
];

function extractFiveLetterWords(text) {
  const out = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const w = line.trim().toUpperCase();
    if (/^[A-Z]{5}$/.test(w)) out.push(w);
  }
  return out;
}

async function fetchWordList(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'ChronoTrivia/1.0' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return extractFiveLetterWords(await res.text());
}

async function fetchWordleWords({ saveToFile = true } = {}) {
  const merged = new Set();

  if (fsSync.existsSync(OUTPUT_PATH)) {
    try {
      const existing = JSON.parse(await fs.readFile(OUTPUT_PATH, 'utf-8'));
      for (const w of existing) {
        const clean = String(w || '').trim().toUpperCase();
        if (/^[A-Z]{5}$/.test(clean)) merged.add(clean);
      }
    } catch {
      // ignore invalid cache
    }
  }

  const results = await Promise.allSettled(WORD_SOURCES.map(fetchWordList));
  let fetchedAny = false;
  let targetCandidates = [];

  results.forEach((res, idx) => {
    if (res.status === 'fulfilled' && res.value.length > 0) {
      fetchedAny = true;
      for (const w of res.value) merged.add(w);
      if (idx === 2) {
        targetCandidates = res.value;
      }
    }
  });

  const sortedWords = Array.from(merged).sort();

  if (saveToFile && fetchedAny && sortedWords.length > 0) {
    await fs.writeFile(OUTPUT_PATH, JSON.stringify(sortedWords, null, 2), 'utf-8');
  }

  return {
    words: sortedWords,
    targets: targetCandidates.length > 0 ? targetCandidates : sortedWords,
  };
}

module.exports = { fetchWordleWords };

if (require.main === module) {
  fetchWordleWords({ saveToFile: true })
    .then(({ words, targets }) => {
      console.log(`Saved ${words.length} 5-letter words (${targets.length} targets) to ${OUTPUT_PATH}`);
    })
    .catch((err) => {
      console.error('Failed to fetch Wordle words:', err);
      process.exitCode = 1;
    });
}
