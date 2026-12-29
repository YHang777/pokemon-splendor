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

test('only the host sets rules, and can change them between games', async (t) => {
  const { join, host } = await setup(t);
  const a = await host('Ann');
  const b = await join('Ben');
  b.send('join-room', a.room.code);
  await until(() => b.room?.players.length === 2, 'joined');
  b.send('set-rule', { name: 'targetPoints', value: 30 });
  a.send('set-rule', { name: 'targetPoints', value: 99 });
  a.send('set-rule', null);
  a.send('set-rule', { name: 'tokenLimit', value: 12 });
  await until(() => b.room.rules.tokenLimit === 12, 'rule shared');
  assert.deepEqual(b.room.rules, { ...G.STANDARD_RULES, tokenLimit: 12 });
  a.send('start-game');
  await until(() => a.game && b.game, 'started');
  assert.equal(b.game.rules.tokenLimit, 12);
  a.send('set-rule', { name: 'tokenLimit', value: 8 }); // not during a game
  a.send('back-to-room');
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(b.room.status, 'playing');
  assert.equal(b.room.rules.tokenLimit, 12);
  const c = await host('Cy');
  c.send('add-bot');
  c.send('set-rule', { name: 'targetPoints', value: 12 });
  c.send('start-game');
  await until(() => c.game, 'second game');
  const end = Date.now() + 8000;
  let sent = 0;
  while (c.room.status !== 'finished' && Date.now() < end) {
    const { game } = c;
    if (game.you.isTurn && sent !== game) { sent = game; c.send('game-action', chooseMove(game)); }
    await new Promise((resolve) => setTimeout(resolve, 2)); // under the message limit
  }
  assert.equal(c.room.status, 'finished');
  c.send('back-to-room');
  await until(() => c.room.status === 'waiting', 'back in the room');
  c.send('set-rule', { name: 'targetPoints', value: 24 });
  c.send('start-game');
  await until(() => c.game.rules.targetPoints === 24, 'new rules used');
});

test('computers finish games under every mix of rules', () => {
  const mixes = Object.entries(G.RULE_CHOICES).reduce((list, [name, values]) =>
    list.flatMap((rules) => values.map((value) => ({ ...rules, [name]: value }))), [{}]);
  mixes.forEach((rules) => [2, 4].forEach((n) => {
    const game = G.initializeGame(Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` })), rules);
    let moves = 0;
    while (game.phase === 'playing') {
      const { id } = game.players[game.currentPlayerIndex];
      const result = G.processAction(game, id, chooseMove(G.viewFor(game, id)));
      assert.ok(result.success, `${result.error} ${JSON.stringify(rules)}`);
      assert.ok(++moves < 3000, `never ended ${JSON.stringify(rules)}`);
    }
    assert.ok(game.winnerIds.length > 0);
  }));
});

test('chat reaches the room, is kept for refreshes, and says who left', async (t) => {
  const { join, host } = await setup(t);
  const listen = (page) => {
    page.chat = [];
    page.socket.on('chat-history', (all) => { page.chat = [...all]; });
    page.socket.on('chat-message', (m) => page.chat.push(m));
    return page;
  };
  const texts = (page) => page.chat.map(({ text }) => text);
  const a = listen(await host('Ann'));
  const b = listen(await join('Ben'));
  const outsider = listen(await host('Cy'));
  b.send('join-room', a.room.code);
  await until(() => texts(a).includes('Ben joined') && texts(b).includes('Ben joined'), 'join note');
  a.send('chat', '  hello  ');
  a.send('chat', '   ');
  a.send('chat', { bad: true });
  a.send('chat', 'x'.repeat(500));
  await until(() => b.chat.length >= 4, 'messages');
  const hello = b.chat.find(({ text }) => text === 'hello');
  assert.deepEqual([hello.from, hello.name], [a.session.id, 'Ann']);
  assert.equal(b.chat.at(-1).text.length, 200);
  for (let i = 0; i < 12; i += 1) b.send('chat', `spam ${i}`);
  await until(() => b.errors.includes('Slow down a little'), 'spam refused');
  assert.equal(texts(a).filter((text) => text.startsWith('spam')).length, 10);
  b.socket.close();
  const again = listen(await join(null, b.session.token));
  await until(() => again.room?.players.every((p) => p.connected), 'back');
  a.send('leave-room');
  await until(() => texts(again).includes('Ann left the room') && texts(again).includes('Ben is now the host'), 'leave note');
  assert.equal(again.room.host, b.session.id);
  assert.ok(!texts(outsider).some((text) => /hello|spam|Ann/.test(text)));
});

test('voice passes through the server only to people talking in the same room', async (t) => {
  const { join, host } = await setup(t, { maxSounds: 12 });
  const a = await host('Ann');
  const b = await join('Ben');
  const c = await join('Cy');
  const d = await host('Di');
  b.send('join-room', a.room.code);
  c.send('join-room', a.room.code);
  await until(() => a.room.players.length === 3, 'joined');
  const heard = [];
  [a, b, c, d].forEach((page) => page.socket.on('sound', (s) => heard.push([page.session.name, s.from, [...s.data]])));
  a.send('sound', Buffer.from([1])); // not in voice yet
  [a, b, d].forEach((page) => page.send('voice', { on: true }));
  await until(() => a.room.players.filter((p) => p.voice).length === 2 && d.room.players[0].voice, 'in voice');
  c.send('sound', Buffer.from([2])); // Cy is not in voice
  a.send('sound', { to: [d.session.id], data: Buffer.from([2]) });
  a.send('sound', Buffer.alloc(3000));
  a.send('sound', 'text');
  a.send('sound');
  a.send('sound', Buffer.from([4, 5]));
  await until(() => heard.length > 0, 'voice passed on');
  for (let i = 0; i < 30; i += 1) a.send('sound', Buffer.from([9]));
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.deepEqual(heard[0].slice(1), [a.session.id, [4, 5]]);
  assert.equal(heard.length, 7); // the first, and six more before the limit of 12
  assert.ok(a.socket.connected);
  const back = [];
  [b, c].forEach((page) => page.socket.on('sound-test', (s) => back.push([page.session.id, [...s]])));
  c.send('sound-test', Buffer.from([7])); // not in voice
  b.send('sound-test', Buffer.from([8]));
  await until(() => back.length > 0, 'voice test came back');
  assert.deepEqual(back, [[b.session.id, [8]]]);
  a.socket.close();
  await until(() => !b.room.players[0].voice, 'out of voice when gone');
});

test('tabs learn the current page version, and tabs too old to say theirs must reload', async (t) => {
  const { port } = await setup(t, { page: '/static/js/main.new.js' });
  const open = (hello) => new Promise((resolve) => {
    const socket = connect(`http://localhost:${port}`, { forceNew: true });
    t.after(() => socket.close());
    socket.on('connect', () => socket.emit('hello', hello));
    socket.on('session', (s) => resolve(s.page));
    socket.on('replaced', () => resolve('must reload'));
  });
  assert.equal(await open({ page: '/static/js/main.old.js' }), '/static/js/main.new.js');
  assert.equal(await open({}), 'must reload');
});

test('refreshing cannot hold up a computer or win back time on the clock', async (t) => {
  const { join, host, rooms } = await setup(t, { botDelay: 150, turnUnit: 1000 });
  let a = await host('Ann');
  a.send('add-bot');
  a.send('start-game');
  await until(() => a.game, 'started');
  a.send('game-action', { type: 'take_different', ballTypes: G.COLOURS.slice(0, 3) });
  await until(() => a.game.turn === 2, 'computer turn');
  const { token } = a.session;
  const started = Date.now();
  while (rooms.get(a.room.code).game.turn === 2) {
    assert.ok(Date.now() - started < 1500, 'the computer still moves');
    a = await join(null, token);
  }

  const b = await host('Ben');
  const c = await join('Cat');
  c.send('join-room', b.room.code);
  await until(() => b.room.players.length === 2, 'joined');
  b.send('start-game');
  await until(() => c.game, 'started');
  await new Promise((resolve) => setTimeout(resolve, 200));
  const room = rooms.get(b.room.code);
  b.socket.close();
  c.socket.close();
  await until(() => room.pausedWith, 'paused');
  const back = await join(null, b.session.token);
  assert.ok(back.game.turnEndsIn <= 59850, 'the clock goes on where it was');
});

test('nobody can pose as someone else or hide their name', async (t) => {
  const { join, host } = await setup(t);
  const a = await host('Hang');
  for (const name of ['hang', '\u202eHang\u200b']) (await join(name)).send('join-room', a.room.code);
  await until(() => a.room.players.length === 3, 'joined');
  assert.deepEqual(a.room.players.map((p) => p.name).sort(), ['Hang', 'Hang 3', 'hang 2']);
  const hidden = await join('\u200b\u3164');
  hidden.send('join-room', a.room.code);
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(hidden.room, null);
});

test('a room for six: the host picks the seats, and a full game plays out', async (t) => {
  const { join, host } = await setup(t);
  const a = await host('Ann');
  const b = await join('Ben');
  b.send('join-room', a.room.code);
  await until(() => a.room.players.length === 2, 'joined');
  b.send('set-size', 6);
  a.send('set-size', 7);
  a.send('set-size', 1);
  a.send('set-size', 6);
  await until(() => a.room.maxPlayers === 6, 'six seats');
  assert.equal(a.room.turnSeconds, 30);
  for (let i = 0; i < 6; i += 1) a.send('add-bot');
  await until(() => a.room.players.length === 6, 'full');
  a.send('set-size', 4);
  assert.equal(new Set(a.room.players.map((p) => p.name)).size, 6);
  a.send('start-game');
  await until(() => a.game && b.game, 'started');
  assert.equal(a.room.maxPlayers, 6);
  b.socket.close(); // the computer plays on for Ben
  const seen = new Set();
  await until(() => {
    if (a.game.you.isTurn && !seen.has(`${a.game.turn}${a.game.step}${a.game.lastAction?.seq}`)) {
      seen.add(`${a.game.turn}${a.game.step}${a.game.lastAction?.seq}`);
      a.send('game-action', chooseMove(a.game));
    }
    return a.game.phase === 'finished';
  }, 'finished', 20000);
  assert.ok(a.game.winnerIds.length);
});
