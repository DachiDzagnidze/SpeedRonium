const fs = require('node:fs/promises');
const path = require('node:path');
const { getEra, stripYearFromText, containsExactYear } = require('./eraly_events.js');

const OUTPUT_PATH = path.join(__dirname, 'wikitrivia_cases.json');

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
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

async function fetchWikiTriviaCases({ sampleDays = 10, saveToFile = true } = {}) {
  const pickedDates = new Set();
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
      console.warn(`WikiTrivia fetch failed for ${m}/${d}:`, reason.message);
      results.push({ status: 'rejected', reason });
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  const seenTitles = new Set();
  const cases = [];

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

      const cleaned = stripYearFromText(ev.text, year);
      if (cleaned.length < 20) continue;
      const summary = cleaned.endsWith('.')
        ? capitalize(cleaned)
        : `${capitalize(cleaned)}.`;

      const rawCat = String(primaryPage?.description || '').split(',')[0].trim();
      const catHasSpoiler =
        /\b\d{3,4}s?\b/.test(rawCat) ||
        /\b(from|since|until|in|between|c\.|circa)\s+\d/i.test(rawCat) ||
        /\b\d{1,2}(st|nd|rd|th)[\s-]*century\b/i.test(rawCat) ||
        /\b(1\d|20)\d*$/.test(rawCat);
      const category = rawCat && !catHasSpoiler
        ? capitalize(rawCat.slice(0, 36))
        : 'Historical Event';

      cases.push({
        id: `wt-${year}-${cases.length + 1}`,
        title,
        category,
        year,
        summary,
      });
    }
  }

  if (saveToFile && cases.length > 0) {
    await fs.writeFile(OUTPUT_PATH, JSON.stringify(cases, null, 2), 'utf-8');
  }

  return cases;
}

module.exports = { fetchWikiTriviaCases };

if (require.main === module) {
  fetchWikiTriviaCases({ sampleDays: 12, saveToFile: true })
    .then((cases) => {
      console.log(`Saved ${cases.length} WikiTrivia cases to ${OUTPUT_PATH}`);
    })
    .catch((err) => {
      console.error('Failed to fetch WikiTrivia cases:', err);
      process.exitCode = 1;
    });
}
