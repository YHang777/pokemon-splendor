const express = require('express');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const attachRooms = require('./rooms');

const MAX_CONNECTIONS = 500;

// Only pages from this same address may connect, so other websites can't. The
// port may differ: in development the page is on 3000 and the server on 3001.
function isOurPage({ headers }) {
  if (!headers.origin) return true;
  try {
    return new URL(headers.origin).hostname === new URL(`http://${headers.host}`).hostname;
  } catch {
    return false;
  }
}

// Which version of the page is being served, so tabs left open can tell that
// they are out of date.
function servedPage() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, '../client/build/asset-manifest.json'), 'utf8')).files['main.js'];
  } catch {
    return null; // not built, as in development
  }
}

function createServer(options) {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
    next();
  });
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: true },
    maxHttpBufferSize: 1e4,
    allowRequest: (req, done) => done(null, isOurPage(req) && io.engine.clientsCount < MAX_CONNECTIONS)
  });
  const { rooms, players } = attachRooms(io, options);

  app.get('/health', (req, res) => {
    res.json({ status: 'OK', rooms: rooms.size, players: players.size });
  });

  // After `npm run build`, this one port serves the whole game.
  const build = path.join(__dirname, '../client/build');
  if (fs.existsSync(build)) {
    app.use(express.static(build, {
      // Always ask for the newest page. The scripts have a new name each time.
      setHeaders: (res, file) => { if (file.endsWith('.html')) res.set('Cache-Control', 'no-cache, must-revalidate'); }
    }));
  }

  return { server, io, rooms };
}

if (require.main === module) {
  const port = process.env.PORT || 3001;
  createServer({ online: process.env.ONLINE === 'true', page: servedPage() }).server.listen(port, '0.0.0.0', () => console.log(`Game server running on port ${port}`));
}

module.exports = createServer;
module.exports.servedPage = servedPage;
