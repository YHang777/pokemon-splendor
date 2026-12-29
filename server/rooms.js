const crypto = require('crypto');
const os = require('os');
const Game = require('./gameLogic');
const { chooseMove, quickMove } = require('./bot');

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L or O
const BOT_NAMES = ['Pip', 'Juniper', 'Moss', 'Clover'];
const TIMER_CHOICES = [0, 30, 60, 90];

const DEFAULTS = {
  botDelay: 1300, // pause before each computer move, so people can follow it
  awayDelay: 20000, // how long a disconnected player's turn waits
  seatHold: 60000, // how long a seat is held outside a running game
  abandonAfter: 10 * 60000, // a running game nobody is connected to
  turnUnit: 1000, // milliseconds per timer second (tests shorten this)
  online: false, // on a public site, rooms are joined only by code or link
  maxRooms: 200,
  maxMessages: 80, // from one page in 10 seconds
  maxSounds: 200, // tenths of a second of voice from one page in 10 seconds
  maxWrongCodes: 15, // from one page, so codes can't be guessed
  maxChat: 10, // messages from one page in 10 seconds
  // Helps players' browsers find each other for voice chat.
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};

const SOUND_BYTES = 2000; // the most in one piece of voice
const CHAT_KEPT = 60; // latest messages, for people who join or refresh

const cleanText = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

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
    host: room.host,
    status: room.status,
    maxPlayers: room.maxPlayers,
    turnSeconds: room.turnSeconds,
    rules: room.rules,
    players: room.players.map(({ id, name, isBot, connected, voice, muted }) => ({ id, name, isBot, connected, voice: !!voice, muted: !!muted }))
  });
  const roomList = () => (config.online ? [] : [...rooms.values()]).filter((room) => room.status === 'waiting').map((room) => ({
    code: room.code,
    host: room.players.find(({ id }) => id === room.host)?.name,
    players: room.players.length,
    maxPlayers: room.maxPlayers
  }));
  const gameView = (room, player) => ({
    ...Game.viewFor(room.game, player.id),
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
    const move = choose(Game.viewFor(room.game, player.id));
    const result = Game.processAction(room.game, player.id, move);
    if (!result.success) throw new Error(`Computer move failed: ${result.error}`);
    if (reason && room.game.lastAction) room.game.lastAction.reason = reason;
  }

  function finishTurnFor(room, player, choose, reason) {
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
      room.scheduledTurn = null; // paused; the clock restarts when someone returns
      return;
    }
    const player = currentPlayer(room);
    if (room.scheduledTurn !== room.game.turn) {
      room.scheduledTurn = room.game.turn;
      room.deadline = room.turnSeconds && !player.isBot
        ? Date.now() + room.turnSeconds * config.turnUnit : null;
    }
    const run = (delay, move) => {
      room.timer = setTimeout(() => {
        try { move(); afterMove(room); } catch (error) { console.error(error); }
      }, Math.max(0, delay));
    };
    if (player.isBot) {
      run(config.botDelay, () => computerMove(room, player, chooseMove));
    } else if (!player.connected) {
      const wait = Math.min(config.awayDelay, room.deadline ? room.deadline - Date.now() : Infinity);
      run(wait, () => finishTurnFor(room, player, chooseMove, 'away'));
    } else if (room.deadline) {
      run(room.deadline - Date.now(), () => finishTurnFor(room, player, quickMove, 'timeout'));
    }
  }

  function afterMove(room) {
    if (room.game.phase === Game.PHASES.FINISHED) room.status = 'finished';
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
        Game.removePlayer(room.game, player.id);
        afterMove(room);
      }
      sendRoom(room);
    }
    sendList();
  }

  function enter(room, player) {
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
      if (packet[0] === 'sound') {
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
      player = typeof data?.token === 'string' ? players.get(data.token) : null;
      if (player) {
        // Same seat opened twice: the newest page wins.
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
        iceServers: config.iceServers
      });
      if (room) {
        socket.emit('chat-history', room.chat);
        sendRoom(room);
      }
    });

    listen('set-name', (value) => {
      const name = cleanText(value, 16);
      if (player && !player.room && name) player.name = name;
    });

    on('create-room', (data) => {
      if (player.room) return;
      if (rooms.size >= config.maxRooms) {
        refuse('Every table is busy. Please try again soon');
        return;
      }
      const room = {
        code: newCode(),
        host: player.id,
        status: 'waiting',
        maxPlayers: [2, 3, 4].includes(data?.maxPlayers) ? data.maxPlayers : 4,
        turnSeconds: 60,
        rules: { ...Game.STANDARD_RULES },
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

    onHost('set-timer', (room, seconds) => {
      if (!TIMER_CHOICES.includes(seconds)) return;
      room.turnSeconds = seconds;
      sendRoom(room);
    });

    onHost('set-rule', (room, data) => {
      if (!Game.isRule(data?.name, data?.value)) return;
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
      room.game = Game.initializeGame(room.players, room.rules);
      room.status = 'playing';
      room.scheduledTurn = null;
      schedule(room);
      sendGame(room);
      sendRoom(room);
      sendList();
    });

    on('game-action', (action) => {
      const room = roomOf(player);
      if (!room?.game) return;
      const result = Game.processAction(room.game, player.id, action);
      if (result.success) afterMove(room);
      else refuse(result.error);
    });

    on('chat', (value) => {
      const room = roomOf(player);
      const text = cleanText(value, 200);
      if (!room || !text) return;
      chats += 1;
      if (chats > config.maxChat) refuse('Slow down a little');
      else say(room, text, player);
    });

    // Voice goes straight between browsers where it can. The server says who is
    // in, and passes on the messages two browsers need to find each other.
    on('voice', (data) => {
      const room = roomOf(player);
      if (!room) return;
      player.voice = data?.on === true;
      player.muted = data?.muted === true;
      sendRoom(room);
    });

    on('signal', (data) => {
      const other = roomOf(player)?.players.find(({ id }) => id === data?.to);
      if (!player.voice || !other?.voice || other === player) return;
      if (!['offer', 'answer'].includes(data.type) || typeof data.sdp !== 'string') return;
      io.to(channel(other)).emit('signal', { from: player.id, type: data.type, sdp: data.sdp });
    });

    // Voice itself, for browsers that can't reach each other. It is never kept.
    on('sound', (data) => {
      const room = roomOf(player);
      if (!room || !player.voice || !Array.isArray(data?.to)) return;
      if (!Buffer.isBuffer(data.data) || data.data.length > SOUND_BYTES) return;
      room.players.filter((other) => other !== player && other.voice && data.to.includes(other.id)).forEach((other) => {
        io.to(channel(other)).emit('sound', { from: player.id, data: data.data });
      });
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
