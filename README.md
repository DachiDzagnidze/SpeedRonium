# Speedronium

A pixel-art quiz race in the browser. One run is five short games in a shuffled order, played against the clock. The faster and better you play, the more points you get.

**Play it: https://speedronium-9uuj.onrender.com/** (the first visit after a quiet time can take up to a minute, because the free server falls asleep)

- [How a run works](#how-a-run-works)
- [The five games](#the-five-games)
- [Features](#features)
- [How it is built](#how-it-is-built)
- [Folders and files](#folders-and-files)
- [The database](#the-database)
- [The API](#the-api)
- [Run it on your computer](#run-it-on-your-computer)
- [Put it online](#put-it-online)
- [What is not there yet](#what-is-not-there-yet)

## How a run works

1. Sign up or log in. You need an account to play.
2. Press **Start run**. The server picks the questions and shuffles the five games.
3. You start with **500 points**. Every game can bring up to **100** more, so the best result is **1000**.
4. Time costs points in every game. Skipping a game, or running out of time in it, usually costs **100 points** and gives rank F.
5. At the end you see your score, your rank and every game in a table. Your best run goes on the leaderboard.

| Rank | Points for the whole run | Points in one game |
|---|---|---|
| S+ | 950 | 95 |
| S | 850 | 85 |
| A | 700 | 70 |
| B | 550 | 55 |
| C | 400 | 40 |
| D | more than 100 | 20 |
| F | the rest | the rest, and every skipped game |

## The five games

| Game | What you do | Limit | How the points work |
|---|---|---|---|
| **Eraly** | Guess the year of three historical events | 30 seconds for each | The closer the year, the more points (exact = 100). A time bonus of 200 loses 2 each second. |
| **Wordle** | Find a five-letter word | 6 tries, 3:20 | 300, 300, 200, 150, 100 or 50 for solving it on try 1 to 6. A time bonus of 200 loses 1 each second. |
| **Chess Puzzle** | Find the best moves in three puzzles | 5 wrong moves in a puzzle, 1:40 | 100 for a puzzle, 20 less for each wrong move, and the average counts. Each second costs 2 points. |
| **WikiTrivia** | Put 8 event cards in the right place on a timeline | 3 lives, 1:30 | 320 for the cards, 40 less for each mistake. A time bonus of 180 loses 2 each second. |
| **Globle** | Find the hidden country on the globe | any number of guesses, 3:20 | 300, one less for each wrong country. A time bonus of 200 loses 1 each second. |

In Eraly, Wordle, WikiTrivia and Globle those points add up to 500 and are then divided by 5, so every game is worth 100.

Some details:

- **Eraly**: the landscape behind the game changes with the year you choose, from the ancient world to the internet age.
- **Wordle**: 20,220 words are accepted. The hidden word is one of 664 everyday words.
- **Chess**: the puzzles come from real games on Lichess. The chess engine Stockfish rates your moves.
- **WikiTrivia**: 254 cards with pictures from Wikipedia, turned into pixel art. You can drag a card, or use the arrow keys and Enter.
- **Globle**: 197 countries. After each guess you see how far away you are, in which direction to look, and a colour from cold to hot. The hidden country is picked by continent first, so it is not always the same part of the world, and a player does not get one of their last 40 countries again.

## Features

**Playing**
- Five games in a new order every time, with a live score and rank
- After you skip a game you see the answer (not in WikiTrivia). When the time runs out you see it too.
- A hero, a stopwatch with legs, who runs through the background, comments on the game and jumps against the screen when time is short
- A different landscape for every era, and an animation when a game is lost
- A small jump-and-collect-coins game on the title screen
- A result page with every game, your personal records and a **Copy result** button

**Accounts**
- Sign up with a nickname, an email and a password, and stay logged in for up to a year
- One nickname belongs to one person. `Nika`, `NIKA` and `Níka` count as the same name.
- Rude nicknames are blocked, also when they are written with numbers or dots
- In the account window you can change your email, password and region, log out other devices or delete the account

**Leaderboard**
- Top 100 of the world, or of one region
- One row for each player, with their best run. With equal points the faster run wins.
- The server checks each score, so nobody can send points they did not win

**Settings**
- Sound and volume, fewer animations, screen shake, full screen, hero comments, flat map instead of the 3D globe

**Phones and trouble**
- Its own layout for phones, upright and sideways, with a globe you can turn with a finger
- A loading screen, a 404 page, and clear messages when the internet or the server is gone
- An update of the site does not end the runs that are being played

## How it is built

```
Browser (React) ──/api──> Server (Express) ──> Neon (PostgreSQL)
                              │
                              ├── Stockfish: rates chess moves
                              └── Wikipedia, Lichess, word lists: fresh questions when the server starts
```

| Part | Made with |
|---|---|
| Website | React 19, Vite 8 |
| 3D globe | Three.js. The flat map uses WebGL and d3-geo. |
| Background, hero, effects | Our own pixel-art code on canvas, without a game engine |
| Sounds | Made in the browser with the Web Audio API, there are no sound files |
| Server | Node.js 24, Express 5 |
| Chess | chess.js for the rules, Stockfish 19 for the ratings |
| Database | PostgreSQL at Neon |
| Hosting | Render, free plan |

### How scores are kept honest

The hidden word, the hidden country and the right years stay on the server until you answer or give up. The server writes down every guess of a run. When a run is saved, it works out how many points were possible at most and how much time was needed at least. A score that is too good is lowered to that.

### How accounts are kept safe

- Passwords are stored only as a scrypt hash, which cannot be turned back into the password.
- The login is a random token in a cookie that scripts on the page cannot read. The database has only its fingerprint.
- Changing the email or password, or deleting the account, asks for the password again.
- After 10 wrong passwords an account has to wait 15 minutes. Each visitor also has a limit on how many requests they can send.
- Other players never see your email.

## Folders and files

```
SpeedRonium/
├── README.md                 this file
├── package.json              the build and start commands for the host
├── render.yaml               how Render runs the site
│
├── backend/                  the server
│   ├── server.cjs            starts everything and has the routes of the games
│   ├── db/
│   │   ├── pool.cjs          the connection to Neon
│   │   └── database.cjs      makes the tables and sends every question to the database
│   ├── services/
│   │   ├── players.js        sign up, log in, log out
│   │   ├── account_changes.js  email, password, region, other devices, delete
│   │   ├── names.js          what a nickname and an email may look like
│   │   ├── keys.js           when two names or two emails count as the same
│   │   ├── rude_words.js     finds rude words in nicknames
│   │   ├── passwords.js      hashes and checks passwords
│   │   ├── limits.js         stops visitors who send too many requests
│   │   ├── leaderboard.js    reads and saves the best scores
│   │   ├── referee.js        checks the score of a run
│   │   ├── run_store.js      keeps the runs that are being played
│   │   ├── hidden_country.js picks the country for Globle
│   │   ├── stockfish.js      rates chess moves
│   │   └── site.js           sends the finished website to the browser
│   ├── sources/              where words, events, puzzles and countries come from
│   ├── data/                 the question data and the list of blocked words
│   └── scripts/build_wiki_deck.js   makes the WikiTrivia cards
│
└── project/                  the website
    ├── index.html            the page and its loading screen
    └── src/
        ├── App.jsx           the run: start, games, score, result
        ├── index.css         all styles
        ├── phone.css         the layouts for phones
        ├── games/            one folder for each game: eraly, wordle, chess, wikitrivia, globle
        ├── components/       account, settings, leaderboard, result, skipped game, error pages
        │   └── ui/           small parts such as icons, windows and the timer
        ├── scene/            the moving background: landscapes, hero, hats, the coin game
        ├── effects/          sounds, sparks, cracked glass, screen shake
        ├── hooks/            shared React logic
        └── utils/            points and ranks, settings, records, talking to the server
```

`backend/node_modules` is installed code from other people. `npm` makes it, so there is nothing to change there.

## The database

The server makes these tables itself the first time it needs them.

| Table | What is in it |
|---|---|
| `players` | nickname, email, password hash, region, the last countries they had in Globle |
| `player_sessions` | who is logged in on which device |
| `leaderboard` | the best run of each player: points, time, rank, games |
| `runs` | runs that are being played, so an update of the site does not end them (usable for 12 hours) |

Settings, coins and personal records are not in the database. They stay in the browser.

## The API

| Address | What it does |
|---|---|
| `GET /api/health` | says whether the server and its questions are ready |
| `GET /api/run/new` | starts a run (only when logged in) |
| `POST /api/eraly/guess`, `/wordle/guess`, `/chess/guess`, `/wikitrivia/place`, `/globle/guess` | one answer in a game |
| `POST /api/{wordle,chess,wikitrivia,globle}/reveal` | gives up and shows the answer |
| `GET /api/leaderboard`, `POST /api/leaderboard` | reads the board, saves a run |
| `GET /api/player`, `POST /api/player/{new,login,logout}` | who is logged in, sign up, log in, log out |
| `POST /api/player/{region,email,password,leave-others,delete}` | account settings |

## Run it on your computer

You need [Node.js 24](https://nodejs.org) and a free PostgreSQL database from [Neon](https://neon.com).

1. Make the file `backend/leaderboards.env` with one line:

   ```
   DATABASE_URL=your connection string from Neon
   ```

   This file is secret. Git ignores it, and it must never be uploaded.

2. Start the server in one terminal:

   ```
   cd backend
   npm install
   npm run dev
   ```

3. Start the website in a second terminal:

   ```
   cd project
   npm install
   npm run dev
   ```

4. Open http://localhost:5173.

To play on a phone in the same Wi-Fi, use `npm run dev -- --host` in step 3 and open the "Network" address it shows.

## Put it online

The site runs on [Render](https://render.com). The file `render.yaml` tells it what to do: build the website, then start one server that sends both the website and the API.

1. In Render choose **New → Blueprint** and pick this repository.
2. Paste the Neon connection string where it asks for `DATABASE_URL`.
3. Press **Deploy**.

After that, every push to `main` updates the site by itself.

## What is not there yet

- A forgotten password cannot be reset, and emails are not checked, because the game does not send emails yet.
- On the free plan the server sleeps after about 15 minutes without visitors, so the next visitor waits.
- The leaderboard keeps only the best run of each player, not a history.
- There are no automatic tests in the repository.

## Thanks to

[Lichess](https://lichess.org) for the chess puzzles, [Stockfish](https://stockfishchess.org) for the chess engine, [Wikipedia](https://www.wikipedia.org) for the events and pictures, and [Natural Earth](https://www.naturalearthdata.com) for the map.
