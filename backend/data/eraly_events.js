const fs = require('node:fs/promises');
const path = require('node:path');

const OUTPUT_PATH = path.join(__dirname, 'eraly_events.json');

function getEra(year) {
  if (year < 500) return 'Late Antiquity';
  if (year < 1400) return 'Middle Ages';
  if (year < 1600) return 'Renaissance';
  if (year < 1750) return 'Early Modern Era';
  if (year < 1900) return 'Modern Era';
  if (year < 1945) return 'Early 20th Century';
  if (year < 1991) return 'Cold War Era';
  return 'Contemporary';
}

function getHint(year) {
  const century = Math.floor((year - 1) / 100) + 1;
  let suffix = 'th';
  if (![11, 12, 13].includes(century % 100)) {
    const map = { 1: 'st', 2: 'nd', 3: 'rd' };
    suffix = map[century % 10] || 'th';
  }
  return `${century}${suffix} century`;
}

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

function stripYearFromText(text, year) {
  let out = String(text || '');
  if (year !== undefined && year !== null && String(year).trim() !== '') {
    const y = String(year).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out
      .replace(new RegExp(`\\b(in|on|during|of|since|from|by|until|around|circa|c\\.)\\s+${y}\\b[,:]?\\s*`, 'gi'), '')
      .replace(new RegExp(`\\(\\s*${y}\\s*\\)`, 'g'), '')
      .replace(new RegExp(`\\b${y}\\b`, 'g'), '')
      .replace(/\s+([,.;:!?])/g, '$1')
      .replace(/^\s*[,;:\-–—]+\s*/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
  return out;
}

function containsExactYear(text, year) {
  if (!text || year === undefined || year === null) return false;
  const y = String(year).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${y}\\b`).test(String(text));
}

function containsAnyYearLike(text) {
  if (!text) return false;
  // Matches standalone 3-4 digit years (1000-2099) that could give away the date
  return /\b(1\d{3}|20\d{2})\b/.test(String(text));
}

async function fetchWikipediaDay(month, day) {
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const url = `https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/${mm}/${dd}`;
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'ChronoTrivia/1.0 (https://localhost)',
    },
  });
  if (!response.ok) {
    throw new Error(`Wikipedia HTTP ${response.status}: ${response.statusText}`);
  }
  const data = await response.json();
  return Array.isArray(data.events) ? data.events : [];
}

async function fetchWikiEralyEvents({ sampleDays = 10, saveToFile = true } = {}) {
  const pickedDates = new Set();
  const now = new Date();
  pickedDates.add(`${now.getMonth() + 1}-${now.getDate()}`);

  const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  while (pickedDates.size < sampleDays) {
    const m = Math.floor(Math.random() * 12) + 1;
    const d = Math.floor(Math.random() * daysInMonth[m - 1]) + 1;
    pickedDates.add(`${m}-${d}`);
  }

  const results = [];
  for (const key of pickedDates) {
    const [m, d] = key.split('-').map(Number);
    try {
      const value = await fetchWikipediaDay(m, d);
      results.push({ status: 'fulfilled', value });
    } catch (reason) {
      results.push({ status: 'rejected', reason });
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  const seenTitles = new Set();
  const events = [];

  for (const res of results) {
    if (res.status !== 'fulfilled') continue;
    for (const ev of res.value) {
      const year = Number.parseInt(ev.year, 10);
      if (!Number.isFinite(year) || year <= 0 || year > 2026) continue;
      if (!ev.text || ev.text.length < 25) continue;

      const primaryPage = ev.pages?.[0];
      const rawTitle =
        primaryPage?.normalizedtitle ||
        primaryPage?.title?.replace(/_/g, ' ') ||
        ev.text.split(/[,.]/)[0].slice(0, 60);

      const title = rawTitle.trim();
      if (!title || seenTitles.has(title.toLowerCase())) continue;
      if (containsExactYear(title, year) || containsExactYear(ev.text, year)) continue;
      seenTitles.add(title.toLowerCase());

      const cleanedDesc = stripYearFromText(ev.text, year);
      if (cleanedDesc.length < 20) continue;
      const description = cleanedDesc.endsWith('.')
        ? capitalize(cleanedDesc)
        : `${capitalize(cleanedDesc)}.`;

      events.push({
        id: `wiki-${year}-${events.length + 1}`,
        title,
        description,
        year,
        era: getEra(year),
        hint: getHint(year),
      });
    }
  }

  if (saveToFile && events.length > 0) {
    await fs.writeFile(OUTPUT_PATH, JSON.stringify(events, null, 2), 'utf-8');
  }

  return events;
}

module.exports = {
  fetchWikiEralyEvents,
  getEra,
  getHint,
  stripYearFromText,
  containsExactYear,
  containsAnyYearLike,
};

if (require.main === module) {
  fetchWikiEralyEvents({ sampleDays: 12, saveToFile: true })
    .then((events) => {
      console.log(`Saved ${events.length} Wikipedia events to ${OUTPUT_PATH}`);
    })
    .catch((err) => {
      console.error('Failed to fetch Wikipedia events:', err);
      process.exitCode = 1;
    });
}
