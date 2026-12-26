export const BASE_SCORE = 500;

export const GAME_META = {
  eraly: {
    id: 'eraly',
    name: 'Eraly',
    subtitle: '3 Historical Questions (30s each)',
    timeRate: 0, // Eraly has its own 200-pt timer pool (-2 pts/sec, max 90s)
    maxTimeSec: 90,
    maxAttempts: 3,
    penaltyLabel: '30s/კითხვა | 1s = -2 ქულა (200-დან)',
  },
  wordle: {
    id: 'wordle',
    name: 'Wordle',
    subtitle: '5-Letter Word (20,000+)',
    timeRate: 0, // Wordle has its own 200-pt timer pool (-1 pt/sec)
    maxTimeSec: 200,
    maxAttempts: 6,
    penaltyLabel: '300→50 ქულა | 1s = -1 ქულა (200-დან)',
  },
  chess: {
    id: 'chess',
    name: 'Chess Puzzle',
    subtitle: '3 Tactical Puzzles (Lichess DB)',
    timeRate: 2, // -2 pts/sec
    maxTimeSec: 100,
    maxAttempts: 5,
    penaltyLabel: '1s = -2 ქულა | -20 / შეცდომა',
  },
  wikitrivia: {
    id: 'wikitrivia',
    name: 'WikiTrivia',
    subtitle: 'Build a timeline, card by card',
    timeRate: 0, // WikiTrivia has its own 180-pt timer pool (-2 pts/sec, max 90s)
    maxTimeSec: 90,
    maxAttempts: 3,
    penaltyLabel: '320-დან -40 / შეცდომა | 1s = -2 (180-დან)',
  },
  globle: {
    id: 'globle',
    name: 'Globle',
    subtitle: 'All World Countries Map',
    timeRate: 0, // Globle has its own 200-pt timer pool (-1 pt/sec)
    maxTimeSec: 200,
    maxAttempts: Infinity,
    penaltyLabel: '300-დან -1 / მცდარი | 1s = -1 (200-დან)',
  },
};

export function computeGameRank(score, skipped = false) {
  if (skipped) return 'F';
  if (score >= 95) return 'S+';
  if (score >= 85) return 'S';
  if (score >= 70) return 'A';
  if (score >= 55) return 'B';
  if (score >= 40) return 'C';
  if (score >= 20) return 'D';
  return 'F';
}

export function computeTotalRank(totalScore) {
  if (totalScore >= 950) return 'S+';
  if (totalScore >= 850) return 'S';
  if (totalScore >= 700) return 'A';
  if (totalScore >= 550) return 'B';
  if (totalScore >= 400) return 'C';
  if (totalScore > 100) return 'D';
  return 'F';
}

export function formatTime(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// How tense things are, as a share of the time allowed.
export function getTensionStage(seconds, maxSeconds = 100) {
  const used = seconds / maxSeconds;
  if (used < 0.25) return 'calm';
  if (used < 0.5) return 'warm';
  if (used < 0.75) return 'urgent';
  return 'critical';
}

export function getRankColorClass(rank) {
  switch (rank) {
    case 'S+': return 'rank-s-plus';
    case 'S': return 'rank-s';
    case 'A': return 'rank-a';
    case 'B': return 'rank-b';
    case 'C': return 'rank-c';
    case 'D': return 'rank-d';
    default: return 'rank-f';
  }
}
