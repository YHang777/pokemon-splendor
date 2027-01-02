const crypto = require('crypto');
const os = require('os');
const Splendor = require('./gameLogic');
const splendorBot = require('./bot');
const Tidehaven = require('./tidehaven/logic');
const tidehavenBot = require('./tidehaven/bot');

// The games a room can play. Each has the same functions: see gameLogic.js.
// Rooms made without naming one play Pokemon Splendor.
const GAMES = {
  splendor: { rules: Splendor, bot: splendorBot, timers: [0, 30, 60, 90], usualTimer: (seats) => (seats > 4 ? 30 : 60) }, // shorter waits at a big table
  tidehaven: { rules: Tidehaven, bot: tidehavenBot, timers: [0, 60, 90, 120], usualTimer: () => 90 }
};
const gameNamed = (name) => (typeof name === 'string' && Object.prototype.hasOwnProperty.call(GAMES, name) ? name : 'splendor');

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L or O
const BOT_NAMES = ['Pip', 'Juniper', 'Moss', 'Clover', 'Fern', 'Basil'];
const SIZES = [2, 3, 4, 5, 6]; // seats in a room

const DEFAULTS = {
  botDelay: 1300, // pause before each computer move, so people can follow it
  awayDelay: 20000, // how long a disconnected player's turn waits
  seatHold: 60000, // how long a seat is held outside a running game
  abandonAfter: 10 * 60000, // a running game nobody is connected to
  turnUnit: 1000, // milliseconds per timer second (tests shorten this)
  online: false, // on a public site, rooms are joined only by code or link
  page: null, // the version of the page being served, if known
  maxRooms: 200,
  maxMessages: 80, // from one page in 10 seconds
  maxSounds: 260, // pieces of voice (60 ms each) from one page in 10 seconds
  maxWrongCodes: 15, // from one page, so codes can't be guessed
  maxChat: 10 // messages from one page in 10 seconds
};

const SOUND_BYTES = 2000; // the most in one piece of voice
const CHAT_KEPT = 60; // latest messages, for people who join or refresh

const cleanText = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
// Characters that are invisible or turn text around could be used to pose as
// someone else, or as nobody.
const cleanName = (value) => (typeof value === 'string'
  ? [...value.replace(/\s+/g, ' ').replace(/[\p{C}\u115f\u1160\u2800\u3164\uffa0]/gu, '').trim()].slice(0, 16).join('').trim() : '');
const cleanChat = (value) => (typeof value === 'string' ? cleanText(value.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, ' '), 200) : '');

// "Ann" becomes "Ann 2" in a room that already has an Ann.
function nameIn(room, wanted) {
  const taken = new Set(room.players.map(({ name }) => name.toLowerCase()));
  let name = wanted;
  for (let n = 2; taken.has(name.toLowerCase()); n += 1) name = `${[...wanted].slice(0, 14).join('').trim()} ${n}`;
  return name;
}

// The address friends on the same network can use, if there is one.
function lanAddress() {
  const found = Object.values(os.networkInterfaces()).flat()
    .filter((net) => net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.'))
    .map((net) => net.address);
  return found.find((address) => address.startsWith('192.168.')) || found[0] || null;
}

module.exports = function attachRooms(io, options = {}) {
  const config = { ...DEFAULTS, ...options };
  const rooms = new Map(); // code -> room
  const players = new Map(); // secret token -> player

  const channel = (player) => `player:${player.id}`;
  const roomOf = (player) => rooms.get(player.room);
  const humans = (room) => room.players.filter((player) => !player.isBot);
  const isPlaying = (room) => room.status === 'playing';

  const roomInfo = (room) => ({
    code: room.code,
    gameName: room.gameName,
    host: room.host,
    status: room.status,
    maxPlayers: room.maxPlayers,
    turnSeconds: room.turnSeconds,
    rules: room.rules,
    players: room.players.map(({ id, name, isBot, connected, voice, muted, opus }) => ({ id, name, isBot, connected, voice: !!voice, muted: !!muted, opus: !!opus }))
  });
  const roomList = () => (config.online ? [] : [...rooms.values()]).filter((room) => room.status === 'waiting').map((room) => ({
    code: room.code,
    gameName: room.gameName,
    host: room.players.find(({ id }) => id === room.host)?.name,
    players: room.players.length,
    maxPlayers: room.maxPlayers
  }));
  const gameView = (room, player) => ({
    ...GAMES[room.gameName].rules.viewFor(room.game, player.id),
    turnEndsIn: isPlaying(room) && room.deadline ? Math.max(0, room.deadline - Date.now()) : null
  });

  const sendList = () => io.emit('rooms-updated', roomList());
  const sendRoom = (room) => io.to(room.code).emit('room-updated', roomInfo(room));
  const sendGame = (room) => humans(room).forEach((player) =>
    io.to(channel(player)).emit('game-updated', gameView(room, player)));

  // --- Chat ------------------------------------------------------------

  // A message from a player, or a note from the game when there is no player.
  function say(room, text, player) {
    room.chatCount += 1;
    const message = { id: room.chatCount, from: player?.id || null, name: player?.name || null, text };
    room.chat = [...room.chat, message].slice(-CHAT_KEPT);
    io.to(room.code).emit('chat-message', message);
  }

  // --- Turns -----------------------------------------------------------

  const currentPlayer = (room) =>
    room.players.find(({ id }) => id === room.game.players[room.game.currentPlayerIndex].id);

  function computerMove(room, player, choose, reason) {
    const { rules: Game } = GAMES[room.gameName];
    const move = choose(Game.viewFor(room.game, player.id));
    const result = Game.processAction(room.game, player.id, move);
    if (!result.success) throw new Error(`Computer move failed: ${result.error}`);
    if (reason && room.game.lastAction) room.game.lastAction.reason = reason;
  }

  function finishTurnFor(room, player, choose, reason) {
    const { rules: Game } = GAMES[room.gameName];
    const { turn } = room.game;
    while (room.game.phase === Game.PHASES.PLAYING && room.game.turn === turn) {
      computerMove(room, player, choose, reason);
    }
  }

  // Decide what happens if nobody acts: a computer move, a timeout, or nothing.
  function schedule(room) {
    clearTimeout(room.timer);
    if (!isPlaying(room)) return;
    if (!humans(room).some(({ connected }) => connected)) {
      // Paused. The clock goes on from here when someone returns, so leaving
      // together doesn't buy time.
      if (room.deadline && !room.pausedWith) room.pausedWith = Math.max(5 * config.turnUnit, room.deadline - Date.now());
      return;
    }
    const player = currentPlayer(room);
    const { chooseMove, quickMove } = GAMES[room.gameName].bot;
    if (room.scheduledTurn !== room.game.turn) {
      room.scheduledTurn = room.game.turn;
      room.deadline = room.turnSeconds && !player.isBot
        ? Date.now() + room.turnSeconds * config.turnUnit : null;
    } else if (room.pausedWith && room.deadline) {
      room.deadline = Date.now() + room.pausedWith;
    }
    room.pausedWith = null;
    const run = (delay, move) => {
      room.timer = setTimeout(() => {
        try { move(); afterMove(room); } catch (error) { console.error(error); }
      }, Math.max(0, delay));
    };
    // How long is left of a pause that began earlier. People coming and going
    // must not start it again, or refreshing could hold up the game.
    const still = (kind, delay) => {
      const key = [kind, room.game.id, room.game.turn, room.game.step, room.game.lastAction?.seq].join();
      if (room.wait?.key !== key) room.wait = { key, until: Date.now() + delay };
      return room.wait.until - Date.now();
    };
    if (player.isBot) {
      run(still('bot', config.botDelay), () => computerMove(room, player, chooseMove));
    } else if (!player.connected) {
      const wait = Math.min(still('away', config.awayDelay), room.deadline ? room.deadline - Date.now() : Infinity);
      run(wait, () => finishTurnFor(room, player, chooseMove, 'away'));
    } else if (room.deadline) {
      run(room.deadline - Date.now(), () => finishTurnFor(room, player, quickMove, 'timeout'));
    }
  }

  function afterMove(room) {
    if (room.game.phase === GAMES[room.gameName].rules.PHASES.FINISHED) room.status = 'finished';
    schedule(room);
    sendGame(room);
    if (room.status === 'finished') sendRoom(room);
  }

  // --- Seats -----------------------------------------------------------

  function closeRoom(room) {
    clearTimeout(room.timer);
    room.players.forEach((player) => { player.room = null; });
    rooms.delete(room.code);
  }

  function leave(player) {
    const room = roomOf(player);
    if (!room) return;
    room.players = room.players.filter((other) => other !== player);
    player.room = null;
    player.voice = false;
    io.in(channel(player)).socketsLeave(room.code);
    const left = humans(room);
    if (left.length === 0) {
      closeRoom(room);
    } else {
      say(room, `${player.name} left the room`);
      if (room.host === player.id) {
        const next = left.find(({ connected }) => connected) || left[0];
        room.host = next.id;
        say(room, `${next.name} is now the host`);
      }
      if (isPlaying(room)) {
        GAMES[room.gameName].rules.removePlayer(room.game, player.id);
        afterMove(room);
      }
      sendRoom(room);
    }
    sendList();
  }

  function enter(room, player) {
    if (!player.isBot) player.name = nameIn(room, player.wantedName);
    room.players.push(player);
    player.room = room.code;
    if (!player.isBot) {
      io.in(channel(player)).socketsJoin(room.code);
      io.to(channel(player)).emit('chat-history', room.chat);
      say(room, `${player.name} joined`);
    }
    sendRoom(room);
    sendList();
  }

  // Runs while someone is disconnected, until they return or lose their seat.
  function watchAbsence(player) {
    clearTimeout(player.awayTimer);
    player.awayTimer = setTimeout(() => {
      const room = roomOf(player);
      const abandoned = room && !humans(room).some(({ connected }) => connected)
        && Date.now() - player.awaySince >= config.abandonAfter;
      if (room && isPlaying(room) && !abandoned) {
        watchAbsence(player);
        return;
      }
      leave(player);
      players.delete(player.token);
    }, config.seatHold);
    player.awayTimer.unref();
  }

  function newCode() {
    let code;
    do {
      code = Array.from({ length: 4 }, () => CODE_LETTERS[crypto.randomInt(CODE_LETTERS.length)]).join('');
    } while (rooms.has(code));
    return code;
  }

  // --- Connections -------------------------------------------------------

  io.on('connection', (socket) => {
    let player = null;
    const refuse = (message) => socket.emit('action-error', message);
    // One bad message must never stop everyone's games.
    const listen = (event, handler) => socket.on(event, (data) => {
      try { handler(data); } catch (error) { console.error(error); }
    });
    const on = (event, handler) => listen(event, (data) => { if (player?.name) handler(data); });
    const onHost = (event, handler) => on(event, (data) => {
      const room = roomOf(player);
      if (room && room.host === player.id && !isPlaying(room)) handler(room, data);
    });

    let messages = 0;
    let chats = 0;
    let sounds = 0;
    let wrongCodes = 0;
    const calmDown = setInterval(() => { messages = 0; chats = 0; sounds = 0; }, 10000);
    socket.use((packet, next) => {
      if (packet[0] === 'sound' || packet[0] === 'sound-test') {
        sounds += 1;
        if (sounds <= config.maxSounds) next();
        return;
      }
      messages += 1;
      if (messages > config.maxMessages) socket.disconnect(true);
      else next();
    });

    // First message on every connection. A known token gets its seat back.
    listen('hello', (data) => {
      if (player) return;
      if (config.page && !data?.page) {
        // A tab from before pages could update themselves. This makes it show a
        // button that loads the page again.
        socket.emit('replaced');
        socket.disconnect();
        return;
      }
      player = typeof data?.token === 'string' ? players.get(data.token) : null;
      if (player) {
        // Same seat opened twice: the newest page wins. It takes the seat before
        // the old one goes, so the player never counts as away.
        player.socketId = socket.id;
        io.to(channel(player)).emit('replaced');
        io.in(channel(player)).disconnectSockets();
      } else {
        player = { id: crypto.randomUUID(), token: crypto.randomUUID(), name: '', isBot: false, room: null };
        players.set(player.token, player);
      }
      clearTimeout(player.awayTimer);
      player.connected = true;
      player.voice = false; // the page joins voice again by itself
      player.socketId = socket.id;
      socket.join(channel(player));
      const room = roomOf(player);
      if (room) {
        socket.join(room.code);
        if (isPlaying(room)) schedule(room);
      }
      // The page needs its session before any other message.
      socket.emit('session', {
        token: player.token,
        id: player.id,
        name: player.name,
        rooms: roomList(),
        room: room ? roomInfo(room) : null,
        game: room?.game ? gameView(room, player) : null,
        lanAddress: config.online ? null : lanAddress(),
        page: config.page
      });
      if (room) {
        socket.emit('chat-history', room.chat);
        sendRoom(room);
      }
    });

    listen('set-name', (value) => {
      const name = cleanName(value);
      if (player && !player.room && name) { player.name = name; player.wantedName = name; }
    });

    on('create-room', (data) => {
      if (player.room) return;
      if (rooms.size >= config.maxRooms) {
        refuse('Every table is busy. Please try again soon');
        return;
      }
      const gameName = gameNamed(data?.game);
      const seats = SIZES.includes(data?.maxPlayers) ? data.maxPlayers : 4;
      const room = {
        code: newCode(),
        gameName,
        host: player.id,
        status: 'waiting',
        maxPlayers: seats,
        turnSeconds: GAMES[gameName].usualTimer(seats),
        rules: { ...GAMES[gameName].rules.STANDARD_RULES },
        players: [],
        chat: [],
        chatCount: 0,
        game: null
      };
      rooms.set(room.code, room);
      enter(room, player);
    });

    on('join-room', (value) => {
      if (player.room) return;
      const room = rooms.get(cleanText(value, 8).toUpperCase());
      if (!room) {
        wrongCodes += 1;
        refuse('No room has that code');
        if (wrongCodes >= config.maxWrongCodes) socket.disconnect(true);
      } else if (room.status !== 'waiting') refuse('That game has already started');
      else if (room.players.length >= room.maxPlayers) refuse('That room is full');
      else enter(room, player);
    });

    onHost('add-bot', (room) => {
      if (room.players.length >= room.maxPlayers) return;
      const name = BOT_NAMES.find((candidate) => !room.players.some((other) => other.name === candidate));
      enter(room, { id: crypto.randomUUID(), name, isBot: true, connected: true });
    });

    onHost('remove-bot', (room, id) => {
      room.players = room.players.filter((other) => !(other.isBot && other.id === id));
      sendRoom(room);
      sendList();
    });

    onHost('set-size', (room, seats) => {
      if (!SIZES.includes(seats) || seats < room.players.length) return;
      const { usualTimer } = GAMES[room.gameName];
      // The timer follows, unless the host picked another one.
      if (room.turnSeconds === usualTimer(room.maxPlayers)) room.turnSeconds = usualTimer(seats);
      room.maxPlayers = seats;
      sendRoom(room);
      sendList();
    });

    onHost('set-timer', (room, seconds) => {
      if (!GAMES[room.gameName].timers.includes(seconds)) return;
      room.turnSeconds = seconds;
      sendRoom(room);
    });

    onHost('set-rule', (room, data) => {
      if (!GAMES[room.gameName].rules.isRule(data?.name, data?.value)) return;
      room.rules = { ...room.rules, [data.name]: data.value };
      sendRoom(room);
    });

    // After a game, so the host can change the rules or players before another.
    onHost('back-to-room', (room) => {
      room.status = 'waiting';
      room.game = null;
      sendRoom(room);
      sendList();
    });

    // Also used by the host to play again after a finished game.
    onHost('start-game', (room) => {
      if (room.players.length < 2) {
        refuse('Add a computer player or wait for a friend');
        return;
      }
      room.game = GAMES[room.gameName].rules.initializeGame(room.players, room.rules);
      room.status = 'playing';
      room.scheduledTurn = null;
      room.pausedWith = null;
      schedule(room);
      sendGame(room);
      sendRoom(room);
      sendList();
    });

    on('game-action', (action) => {
      const room = roomOf(player);
      if (!room?.game) return;
      const result = GAMES[room.gameName].rules.processAction(room.game, player.id, action);
      if (result.success) afterMove(room);
      else refuse(result.error);
    });

    on('chat', (value) => {
      const room = roomOf(player);
      const text = cleanChat(value);
      if (!room || !text) return;
      chats += 1;
      if (chats > config.maxChat) refuse('Slow down a little');
      else say(room, text, player);
    });

    // Joining, leaving or muting voice chat.
    on('voice', (data) => {
      const room = roomOf(player);
      if (!room) return;
      player.voice = data?.on === true;
      player.muted = data?.muted === true;
      player.opus = data?.opus === true; // can use the clearer sound format
      sendRoom(room);
    });

    // A piece of someone's voice, passed on to everyone else in voice. Never kept.
    on('sound', (data) => {
      const room = roomOf(player);
      if (!room || !player.voice || !Buffer.isBuffer(data) || data.length > SOUND_BYTES) return;
      room.players.filter((other) => other !== player && other.voice).forEach((other) => {
        io.to(channel(other)).emit('sound', { from: player.id, data });
      });
    });

    // The voice test: the same piece straight back, so one device can check itself.
    on('sound-test', (data) => {
      if (player.voice && Buffer.isBuffer(data) && data.length <= SOUND_BYTES) socket.emit('sound-test', data);
    });

    on('leave-room', () => leave(player));

    listen('disconnect', () => {
      clearInterval(calmDown);
      // Ignore a page that was replaced by a newer one.
      if (!player || player.socketId !== socket.id) return;
      player.connected = false;
      player.voice = false;
      player.awaySince = Date.now();
      watchAbsence(player);
      const room = roomOf(player);
      if (!room) return;
      if (isPlaying(room)) schedule(room);
      sendRoom(room);
    });
  });

  return { rooms, players };
};
