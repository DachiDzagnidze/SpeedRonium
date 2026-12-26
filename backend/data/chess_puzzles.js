// Strictly verified fallback tactical puzzles sampled from real Lichess games (Stockfish-verified).
const FALLBACK_CHESS_PUZZLES = [
  {
    "id": "lc-HL1Ke",
    "title": "Lichess #HL1Ke",
    "theme": "Mate In 1 • One Move • Endgame",
    "rating": 1288,
    "fen": "8/3Q4/1N6/4p3/8/kn4P1/1r2PPK1/q7 b - - 0 51",
    "setupMove": "b3a5",
    "solution": [
      "d7a4"
    ],
    "opponentReplies": [],
    "isMate": true
  },
  {
    "id": "lc-AxztR",
    "title": "Lichess #AxztR",
    "theme": "Endgame • Master • One Move",
    "rating": 1504,
    "fen": "r1bR2n1/p4k1R/1p4p1/4Ppb1/5P2/P3p3/1PP5/4K3 b - - 0 36",
    "setupMove": "f7e6",
    "solution": [
      "d8d6"
    ],
    "opponentReplies": [],
    "isMate": true
  },
  {
    "id": "lc-VDatM",
    "title": "Lichess #VDatM",
    "theme": "One Move • Opening • Mate In 1",
    "rating": 1667,
    "fen": "r1b1nr2/pp2Nppk/1qp3p1/4b3/8/2NB4/PPP3PP/R1BQ3K b - - 3 18",
    "setupMove": "b6f2",
    "solution": [
      "d1h5"
    ],
    "opponentReplies": [],
    "isMate": true
  },
  {
    "id": "lc-Y03Ck",
    "title": "Lichess #Y03Ck",
    "theme": "Endgame • One Move • Mate In 1",
    "rating": 1248,
    "fen": "8/R4p1p/p4k2/1p3nNb/5P2/1B3K1P/PP1r4/8 w - - 5 32",
    "setupMove": "f3e4",
    "solution": [
      "d2d4"
    ],
    "opponentReplies": [],
    "isMate": true
  },
  {
    "id": "lc-9NW3F",
    "title": "Lichess #9NW3F",
    "theme": "One Move • Mate In 1 • Middlegame",
    "rating": 1611,
    "fen": "2k4r/pp3ppp/2p5/2b1pb2/2P5/1PN2KP1/1P2Pn1P/R4B1R w - - 0 17",
    "setupMove": "c3a4",
    "solution": [
      "f5e4"
    ],
    "opponentReplies": [],
    "isMate": true
  },
  {
    "id": "lc-lNj5W",
    "title": "Lichess #lNj5W",
    "theme": "Middlegame • One Move • Mate In 1",
    "rating": 1316,
    "fen": "5k1r/2p3p1/1r1bQp1p/2N5/8/7P/PP4P1/3qR2K b - - 1 28",
    "setupMove": "d1h5",
    "solution": [
      "c5d7"
    ],
    "opponentReplies": [],
    "isMate": true
  },
  {
    "id": "lc-2TESV",
    "title": "Lichess #2TESV",
    "theme": "Middlegame • Discovered Check • One Move",
    "rating": 1301,
    "fen": "2r4r/ppNn1k2/2pP1p2/4p3/2P1P2b/5PK1/PPB3R1/5R2 w - - 3 31",
    "setupMove": "g3h2",
    "solution": [
      "h4f2"
    ],
    "opponentReplies": [],
    "isMate": true
  },
  {
    "id": "lc-gxoFp",
    "title": "Lichess #gxoFp",
    "theme": "One Move • Mate In 1 • Endgame",
    "rating": 1715,
    "fen": "6r1/pp1rp1k1/5pB1/3q4/3P1PP1/1P5Q/PB6/6KR b - - 2 34",
    "setupMove": "g7g6",
    "solution": [
      "h3h7"
    ],
    "opponentReplies": [],
    "isMate": true
  },
  {
    "id": "lc-RStfU",
    "title": "Lichess #RStfU",
    "theme": "Middlegame • One Move • Mate In 1",
    "rating": 1784,
    "fen": "r1b1kbnr/1p1q1p1p/p1np2p1/1N2N1B1/Q1B1P3/8/PP3PPP/R4RK1 b kq - 0 12",
    "setupMove": "c6e5",
    "solution": [
      "b5c7"
    ],
    "opponentReplies": [],
    "isMate": true
  },
  {
    "id": "lc-FJeJV",
    "title": "Lichess #FJeJV",
    "theme": "Middlegame • One Move • Pin",
    "rating": 1539,
    "fen": "r1b1n1k1/pppq1Qpp/3p1b2/8/5B2/1BN5/PPP2PPP/4R1K1 b - - 0 16",
    "setupMove": "d7f7",
    "solution": [
      "e1e8"
    ],
    "opponentReplies": [],
    "isMate": true
  },
  {
    "id": "lc-pP9J5",
    "title": "Lichess #pP9J5",
    "theme": "One Move • Mate In 1 • Middlegame",
    "rating": 1333,
    "fen": "rnbkr3/p2p1ppp/3Q4/2pP4/8/PP1K4/3B1PPP/q6R b - - 3 18",
    "setupMove": "a1h1",
    "solution": [
      "d2a5"
    ],
    "opponentReplies": [],
    "isMate": true
  },
  {
    "id": "lc-ZawK4",
    "title": "Lichess #ZawK4",
    "theme": "Mate In 1 • One Move • Endgame",
    "rating": 1586,
    "fen": "8/p3k1pp/4pn2/2p5/P1B1KP1P/1P4B1/5P2/2b5 w - - 5 33",
    "setupMove": "e4e5",
    "solution": [
      "c1b2"
    ],
    "opponentReplies": [],
    "isMate": true
  }
];

module.exports = { FALLBACK_CHESS_PUZZLES };
