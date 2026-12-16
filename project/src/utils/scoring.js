export const BASE_SCORE = 500;

export const GAME_META = {
  eraly: {
    id: 'eraly',
    name: 'Eraly',
    subtitle: 'Historical Year Guess',
    timeRate: 3, // -3 pts/sec
    maxAttempts: 1,
    penaltyLabel: '1s = -3 ქულა',
  },
  wordle: {
    id: 'wordle',
    name: 'Wordle',
    subtitle: '5-Letter Word (10,500+)',
    timeRate: 1, // -1 pt/sec
    maxAttempts: 6,
    penaltyLabel: '1s = -1 ქულა | -15 / შეცდომა',
  },
  chess: {
    id: 'chess',
    name: 'Chess Puzzle',
    subtitle: 'Find Checkmate (Lichess)',
    timeRate: 2, // -2 pts/sec
    maxAttempts: 5,
    penaltyLabel: '1s = -2 ქულა | -20 / შეცდომა',
  },
  wikitrivia: {
    id: 'wikitrivia',
    name: 'WikiTrivia',
    subtitle: 'Chronological Timeline',
    timeRate: 1, // -1 pt/sec
    maxAttempts: 4,
    penaltyLabel: '1s = -1 ქულა | -25 / შეცდომა',
  },
  globle: {
    id: 'globle',
    name: 'Globle',
    subtitle: '195 Countries Map',
    timeRate: 1, // -1 pt/sec
    maxAttempts: Infinity,
    penaltyLabel: '1s = -1 ქულა | -3 / შეცდომა',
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

export function getTensionStage(seconds) {
  if (seconds < 15) return 'calm';
  if (seconds < 30) return 'warm';
  if (seconds < 50) return 'urgent';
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
