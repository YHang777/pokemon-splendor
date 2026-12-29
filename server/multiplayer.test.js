const test = require('node:test');
const assert = require('node:assert/strict');
const { io: connect } = require('../client/node_modules/socket.io-client');
const createServer = require('./index');
const G = require('./gameLogic');
const { chooseMove, quickMove } = require('./bot');

const FAST = { botDelay: 2, awayDelay: 60, seatHold: 250, abandonAfter: 400, turnUnit: 5 };

async function until(check, what, ms = 4000) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`Timed out: ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

// Starts a server for one test, and `join(name)` opens a player's page on it.
async function setup(t, options) {
  const { server, io, rooms } = createServer({ ...FAST, ...options });
  await new Promise((resolve) => server.listen(0, resolve));
  const pages = [];
  t.after(() => { pages.forEach((p) => p.socket.close()); io.close(); });
  const join = async (name, token) => {
    const page = { errors: [], socket: connect(`http://localhost:${server.address().port}`, { forceNew: true }) };
    pages.push(page);
    page.send = (event, data) => page.socket.emit(event, data);
    page.socket.onAny((event) => { page.first ??= event === 'rooms-updated' ? undefined : event; });
    page.socket.on('connect', () => page.send('hello', { token }));
    page.socket.on('session', (s) => { Object.assign(page, { session: s, room: s.room, game: s.game }); });
    page.socket.on('room-updated', (r) => { page.room = r; });
    page.socket.on('game-updated', (g) => { page.game = g; });
    page.socket.on('action-error', (e) => page.errors.push(e));
    page.socket.on('replaced', () => { page.replaced = true; });
    await until(() => page.session, 'session');
    if (name) page.send('set-name', name);
    return page;
  };
  const host = async (name, maxPlayers = 4) => {
    const page = await join(name);
    page.send('create-room', { maxPlayers });
    await until(() => page.room, 'room');
    return page;
  };
  return { join, host, rooms, port: server.address().port };
}

test('join by code, in any case; wrong, full and started rooms refuse', async (t) => {
  const { join, host } = await setup(t);
  const a = await host('Ann', 2);
  assert.match(a.room.code, /^[A-Z]{4}$/);
  const b = await join('Ben');
  b.send('join-room', 'nope!');
  await until(() => b.errors.length === 1, 'wrong code');
  b.send('join-room', a.room.code.toLowerCase());
  await until(() => b.room?.players.length === 2, 'joined');
  const c = await join('Cy');
  c.send('join-room', a.room.code);
  await until(() => c.errors.length === 1, 'full');
  assert.equal(JSON.stringify(b.room).includes(a.session.token), false);
  b.send('start-game'); // not the host
  a.send('start-game');
  await until(() => a.game && b.game, 'started');
  c.send('join-room', a.room.code);
  await until(() => c.errors.length === 2, 'started');
});

test('a refresh gets the same seat back, and strangers do not', async (t) => {
  const { join, host } = await setup(t);
  const a = await host('Ann');
  const b = await join('Ben');
  b.send('join-room', a.room.code);
  await until(() => a.room.players.length === 2, 'both in');
  a.send('start-game');
  await until(() => a.game && b.game, 'started');
  a.send('game-action', { type: 'reserve_card', tier: 'tier1' });
  await until(() => b.game.turn === 2, 'moved');
  const reserved = a.game.players[0].reserved[0].id;
  a.socket.close();
  await until(() => b.room.players[0].connected === false, 'shown as away');
  const again = await join(null, a.session.token);
  assert.equal(again.first, 'session');
  assert.equal(again.session.id, a.session.id);
  assert.equal(again.session.name, 'Ann');
  assert.equal(again.game.players[0].reserved[0].id, reserved);
  await until(() => b.room.players[0].connected, 'shown as back');
  const twice = await join(null, a.session.token);
  await until(() => again.replaced && !again.socket.connected, 'older page closed');
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(b.room.players[0].connected, true);
  assert.equal(twice.game.you.id, a.session.id);
  const stranger = await join(null, 'made-up-token');
  assert.notEqual(stranger.session.id, a.session.id);
  assert.equal(stranger.game, null);
});

test('the turn timer moves on without spending your stones', async (t) => {
  const { join, host } = await setup(t);
  const a = await host('Ann');
  const b = await join('Ben');
  b.send('join-room', a.room.code);
  a.send('set-timer', 7); // not a valid choice
  a.send('set-timer', 30); // 150 ms here
  await until(() => a.room.turnSeconds === 30 && a.room.players.length === 2, 'ready');
  a.send('start-game');
  await until(() => a.game, 'started');
  assert.ok(a.game.turnEndsIn > 0 && a.game.turnEndsIn <= 150);
  await until(() => a.game.turn === 3, 'both timed out');
  assert.equal(a.game.log[0].reason, 'timeout');
  assert.equal(a.game.log[0].type, 'take');
});

test('an away player is covered, and nothing runs while everyone is away', async (t) => {
  const { join, host, rooms } = await setup(t);
  const a = await host('Ann');
  const b = await join('Ben');
  b.send('join-room', a.room.code);
  a.send('set-timer', 0);
  await until(() => a.room.turnSeconds === 0 && a.room.players.length === 2, 'ready');
  a.send('start-game');
  await until(() => b.game, 'started');
  assert.equal(b.game.turnEndsIn, null);
  a.socket.close();
  await until(() => b.game.turn === 2, 'covered');
  assert.equal(b.game.lastAction.reason, 'away');
  const room = rooms.get(b.room.code);
  b.socket.close();
  await until(() => !b.socket.connected, 'closed');
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.equal(room.game.turn, 2);
  const back = await join(null, b.session.token);
  assert.equal(back.game.turn, 2);
  back.socket.close();
  await until(() => rooms.size === 0, 'abandoned game removed');
});

test('a full game against three computers, then play again and leave', async (t) => {
  const { host, rooms } = await setup(t);
  const a = await host('Ann');
  for (let i = 0; i < 5; i += 1) a.send('add-bot');
  await until(() => a.room.players.length === 4, 'bots seated');
  a.send('remove-bot', a.room.players[3].id);
  await until(() => a.room.players.length === 3, 'one removed');
  a.send('add-bot');
  a.send('set-timer', 0);
  a.send('start-game');
  let sent = '';
  a.socket.on('game-updated', (g) => {
    const key = `${g.id}${g.turn}${g.step}`;
    if (!g.you.isTurn || key === sent) return;
    sent = key;
    a.send('game-action', chooseMove(g));
  });
  await until(() => a.game, 'started');
  if (a.game.you.isTurn) a.send('game-action', chooseMove(a.game));
  await until(() => a.room.status === 'finished', 'finished', 20000);
  assert.deepEqual(a.errors, []);
  assert.ok(Math.max(...a.game.players.map((p) => p.points)) >= 18);
  const first = a.game.id;
  a.send('start-game');
  await until(() => a.game.id !== first, 'second game');
  a.send('leave-room');
  await until(() => rooms.size === 0, 'room closed');
});

test('computers always play legally, finish, and beat simple play', () => {
  let wins = 0;
  let turns = 0;
  for (let n = 0; n < 600; n += 1) {
    const count = 2 + (n % 3);
    const smart = `p${n % count}`;
    const g = G.initializeGame(Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `P${i}` })));
    let steps = 0;
    while (g.phase === 'playing') {
      assert.ok((steps += 1) < 3000, 'never ended');
      const view = G.viewFor(g, g.players[g.currentPlayerIndex].id);
      let move = chooseMove(view);
      if (view.you.id !== smart && g.step === 'action') {
        const first = Object.keys(view.you.payments)[0]; // catches whatever it can, plans nothing
        move = first ? { type: 'catch_pokemon', cardId: first } : quickMove({ ...view, display: { x: [] } });
      }
      const result = G.processAction(g, view.you.id, move);
      assert.ok(result.success, `${result.error} ${JSON.stringify(move)}`);
    }
    turns += g.round;
    if (g.winnerIds.includes(smart)) wins += 1;
  }
  console.log(`planner won ${wins}/600 games, average ${Math.round(turns / 600)} rounds`);
  // Luck alone would win about 217, so this leaves wide room on both sides.
  assert.ok(wins > 270);
});

test('online: rooms stay unlisted, and the server address stays private', async (t) => {
  const { join, host } = await setup(t, { online: true });
  const a = await host('Ann');
  const b = await join('Ben');
  assert.deepEqual(b.session.rooms, []);
  assert.equal(b.session.lanAddress, null);
  b.send('join-room', a.room.code);
  await until(() => a.room.players.length === 2, 'joined by code');
});

test('other websites, floods and code guessing are turned away', async (t) => {
  const { join, port } = await setup(t, { maxMessages: 30, maxWrongCodes: 3 });
  const tryFrom = (origin) => new Promise((resolve) => {
    const socket = connect(`http://localhost:${port}`, {
      forceNew: true, reconnection: false, transports: ['websocket'], extraHeaders: { origin }
    });
    socket.on('connect', () => { socket.close(); resolve(true); });
    socket.on('connect_error', () => { socket.close(); resolve(false); });
  });
  assert.equal(await tryFrom('http://localhost:3000'), true);
  assert.equal(await tryFrom('https://elsewhere.example'), false);
  assert.equal(await tryFrom('null'), false);
  const flood = await join('Flo');
  for (let i = 0; i < 40; i += 1) flood.send('leave-room');
  await until(() => !flood.socket.connected, 'flood dropped');
  const guesser = await join('Gus');
  ['AAAA', 'BBBB', 'CCCC'].forEach((code) => guesser.send('join-room', code));
  await until(() => !guesser.socket.connected, 'guesser dropped');
});

test('nonsense messages never stop a game', async (t) => {
  const { host } = await setup(t, { maxMessages: 5000 });
  const a = await host('Ann');
  const junk = [null, undefined, 0, 'x', [], {}, { type: '__proto__' }, { type: 'constructor' }, { token: {} },
    ...Object.values(G.ACTIONS).flatMap((type) => [{ type }, { type, cardId: {}, tier: '__proto__', ballType: [], ballTypes: [null], tokens: { __proto__: 1, poke: -1 }, fromId: 1 }, { type, ballTypes: 'abc', tokens: 'abc', tier: 'rare' }])];
  const events = ['hello', 'set-name', 'create-room', 'join-room', 'remove-bot', 'set-timer', 'game-action'];
  const bother = () => junk.forEach((data) => events.forEach((event) => a.send(event, data)));
  bother();
  a.send('add-bot');
  a.send('start-game');
  await until(() => a.game, 'started');
  bother();
  a.send('game-action', { type: 'reserve_card', tier: 'tier1' });
  await until(() => a.game.turn >= 3 && a.game.you.isTurn, 'game goes on');
});

test('computers and timeouts cope when stones and decks run out', () => {
  const tiers = ['tier1', 'tier2', 'tier3'];
  for (let n = 0; n < 8; n += 1) {
    [chooseMove, quickMove].forEach((choose) => {
      const g = G.initializeGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]);
      G.COLOURS.forEach((type) => { g.tokenSupply[type] = 0; });
      tiers.filter((_, i) => n & (1 << i)).forEach((tier) => { g.decks[tier] = []; g.display[tier] = []; });
      const result = G.processAction(g, 'a', choose(G.viewFor(g, 'a')));
      assert.ok(result.success, `${choose.name}, case ${n}: ${result.error}`);
    });
  }
});
