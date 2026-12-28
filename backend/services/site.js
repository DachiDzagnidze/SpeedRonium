// Serves the built game (project/dist), so the game and its API share one address when hosted.
const express = require('express');
const fs = require('node:fs');
const path = require('node:path');

const DIST = path.join(__dirname, '..', '..', 'project', 'dist');
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' };

// Files in assets/ carry a hash in their name and never change. The page itself is asked for again each time.
function cacheFor(res, file) {
  const fixed = path.basename(path.dirname(file)) === 'assets';
  res.setHeader('Cache-Control', fixed ? 'public, max-age=31536000, immutable' : 'no-cache');
}

/** The build leaves a small .br copy next to the big files. Browsers that can read it get that one. */
function small(req, res, next) {
  const type = TYPES[path.extname(req.path)];
  if (!type || !req.path.startsWith('/assets/') || !fs.existsSync(path.join(DIST, 'assets', `${path.basename(req.path)}.br`))) return next();
  res.vary('Accept-Encoding');
  if (req.acceptsEncodings('br')) {
    req.url = `/assets/${path.basename(req.path)}.br`;
    res.setHeader('Content-Encoding', 'br');
    res.type(type);
  }
  next();
}

/** Adds the website to `app`. Without a build, as during development, there is nothing to serve. */
function serveSite(app) {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) return;
  app.use(small, express.static(DIST, { setHeaders: cacheFor }));
  app.use((_req, res) => res.status(404).set('Cache-Control', 'no-cache').sendFile(path.join(DIST, '404.html')));
}

module.exports = { serveSite };
