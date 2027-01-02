const test = require('node:test');
const assert = require('node:assert/strict');
const { io: connect } = require('../../client/node_modules/socket.io-client');
const createServer = require('../index');
const { chooseMove } = require('./bot');

const FAST = { botDelay: 2, awayDelay: 60, seatHold: 250, abandonAfter: 400, turnUnit: 5 };
async function until(check, what, ms = 8000) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`Timed out: ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

async function setup(t) {
  const { server, io } = createServer({ ...FAST, maxMessages: 1e6 });
  await new Promise((resolve) => server.listen(0, resolve));
  const pages = [];
  t.after(() => { pages.forEach((p) => p.socket.close()); io.close(); });
  return async (name) => {
    const page = { errors: [], socket: connect(`http://localhost:${server.address().port}`, { forceNew: true }) };
    pages.push(page);
    page.send = (event, data) => page.socket.emit(event, data);
    page.socket.on('connect', () => page.send('hello', {}));
    page.socket.on('session', (s) => { page.session = s; });
    page.socket.on('rooms-updated', (r) => { page.rooms = r; });
    page.socket.on('room-updated', (r) => { page.room = r; });
    page.socket.on('game-updated', (g) => { page.game = g; page.onGame?.(g); });
    page.socket.on('action-error', (e) => page.errors.push(e));
    await until(() => page.session, 'session');
    page.send('set-name', name);
    return page;
  };
}

test('a room plays the game it was made for, and Splendor by default', async (t) => {
  const join = await setup(t);
  const a = await join('Ann');
  const b = await join('Ben');
  a.send('create-room', { maxPlayers: 4, game: 'tidehaven' });
  b.send('create-room', { maxPlayers: 4, game: '__proto__' });
  await until(() => a.room && b.room && a.rooms.length === 2, 'rooms');
  assert.deepEqual([a.room.gameName, b.room.gameName], ['tidehaven', 'splendor']);
  assert.deepEqual(a.rooms.map((r) => r.gameName).sort(), ['splendor', 'tidehaven']);
  b.send('set-rule', { name: 'map', value: 'twins' });
  a.send('set-rule', { name: 'map', value: 'twins' });
  a.send('set-timer', 120);
  await until(() => a.room.turnSeconds === 120, 'timer');
  assert.equal(a.room.rules.map, 'twins');
  assert.equal(b.room.rules.map, undefined);
});

test('two people and a computer play a whole game, trading on the way', async (t) => {
  const join = await setup(t);
  const a = await join('Ann');
  a.send('create-room', { maxPlayers: 4, game: 'tidehaven' });
  await until(() => a.room, 'room');
  const b = await join('Ben');
  b.send('join-room', a.room.code);
  a.send('add-bot');
  a.send('set-timer', 0);
  a.send('set-rule', { name: 'targetPoints', value: 8 });
  a.send('set-rule', { name: 'map', value: 'cays' });
  await until(() => a.room.players.length === 3 && a.room.rules.map === 'cays', 'ready');
  let traded = false;
  let asked = false;
  [a, b].forEach((page) => {
    page.onGame = (view) => {
      if (view.phase !== 'playing') return;
      const { you, offer } = view;
      traded = traded || view.lastAction?.type === 'trade';
      if (offer && offer.from !== you.id) {
        if (!offer.yes.includes(you.id) && !offer.no.includes(you.id)) {
          page.send('game-action', { type: 'answer_offer', yes: Object.entries(offer.get).every(([g, n]) => you.goods[g] >= n) });
        }
        return;
      }
      if (!you.isTurn) return;
      if (offer) {
        if (offer.yes.length) page.send('game-action', { type: 'accept', with: offer.yes[0] });
        else if (offer.no.length === 2) page.send('game-action', { type: 'cancel_offer' });
        return;
      }
      const goods = Object.keys(you.goods);
      const spare = goods.find((g) => you.goods[g] >= 2);
      const lack = goods.find((g) => you.goods[g] === 0);
      if (!traded && view.step === 'main' && spare && lack && asked !== view.turn) {
        asked = view.turn;
        page.send('game-action', { type: 'offer', give: { [spare]: 1 }, get: { [lack]: 1 } });
      } else page.send('game-action', chooseMove(view));
    };
  });
  a.send('start-game');
  await until(() => a.game?.phase === 'finished', 'finished', 60000);
  await until(() => a.room.status === 'finished', 'room finished');
  assert.ok(traded);
  assert.deepEqual([...a.errors, ...b.errors], []);
  assert.ok(a.game.players.find((p) => p.id === a.game.winnerIds[0]).points >= 8);
});

test('timeouts and people leaving keep the game going', async (t) => {
  const join = await setup(t);
  const a = await join('Ann');
  a.send('create-room', { maxPlayers: 4, game: 'tidehaven' });
  await until(() => a.room, 'room');
  const b = await join('Ben');
  b.send('join-room', a.room.code);
  a.send('add-bot');
  a.send('set-timer', 60);
  await until(() => a.room.players.length === 3 && a.room.turnSeconds === 60, 'ready');
  a.send('start-game');
  await until(() => a.game?.round >= 1, 'setup by timeout', 15000);
  b.send('leave-room');
  await until(() => a.game.players[1].left, 'left');
  const { turn } = a.game;
  await until(() => a.game.turn > turn + 2, 'still going');
});
