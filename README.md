# Wildbond

A web multiplayer creature-collecting strategy game for 2 to 4 players. Take tokens, catch creatures, evolve them, and reach 18 points.

- Play online or on your home network, with a room code or invite link
- Fill empty seats with computer players
- Optional turn timer, and your seat is kept if you lose connection

Built with React, Node.js, Express and Socket.IO.

## Start

You need Node.js 18 or newer. The first time, run `npm run install-all`.

- **Play with friends:** `npm run play`, then open `http://localhost:3001`. One address serves everything.
- **Work on the code:** `npm run dev`, then open `http://localhost:3000`. The page updates as you edit.

## How to play

Each turn:

1. **Do one thing:** take 3 different tokens, take 2 the same (if 4 or more are left), reserve a card and gain a Master Ball, or catch a creature.
2. **Return tokens** if you hold more than 10.
3. **Evolve one creature** (optional) if your bonuses meet its cost and the next stage is face up or in your reserve. Tokens can't pay for this.

You can hold up to 3 reserved cards. Rare and legendary cards can't be reserved. Each creature you catch gives a bonus that makes later cards cheaper.

When someone reaches 18 points, the round is finished. Most points wins; ties go to whoever evolved more, then to whoever has more creatures.

| Token | Colour | Key in the card data |
|---|---|---|
| Poké Ball | Red | `poke` |
| Great Ball | Blue | `great` |
| Ultra Ball | Black | `ultra` |
| Heal Ball | Pink | `heal` |
| Quick Ball | Yellow | `quick` |
| Master Ball (any colour) | Purple | `master` |

## Changing the creatures

The pictures are in `client/public/pokemon-images/` and `client/public/token-images/`. Keep this repository private while they are in it.

Edit `server/families.js`. To replace a whole evolution family, change `name` and `image` for its three members and put the pictures in `client/public/pokemon-images/`. Costs stay the same. Restart the server afterwards.

Token names, colours and the game name are in `client/src/theme.js`.

## Playing together

1. Create a room and send friends the link or the four-letter code. On your own computer, the link works for anyone on the same network, if your firewall allows the port (3001 for `play`; 3000 and 3001 for `dev`). Once deployed, it works for anyone.
2. Fill empty seats with computer players, and choose a turn timer: off, 30, 60 or 90 seconds. It starts at 60.
3. If someone refreshes or loses connection, they get their seat back in the same tab. Until then a computer plays their turns. If everyone leaves, the game pauses for about 10 minutes.
4. When time runs out, the player takes tokens automatically and the turn moves on.

Games are kept in memory, so restarting the server ends them.

## Put it online with Render

Create a **Web Service**, not a Static Site: the game needs its Node server running.

| Setting | Value |
|---|---|
| Language | Node |
| Branch | `main` |
| Root Directory | leave blank |
| Build Command | `npm run install-all && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/health` |
| Environment variable | `ONLINE` = `true` |

- `ONLINE=true` hides the list of open rooms, so people join only by code or link.
- Render sets `PORT` itself. Elsewhere the server uses 3001 if `PORT` isn't set.
- The build goes to `client/build`, and the server serves it. No publish directory is needed.
- Use one instance, because games are kept in memory. A redeploy ends any games in progress.
- `react-scripts: not found` means the build command is missing `install-all`.

## Project structure

```
server/index.js             Starts the server
server/rooms.js             Rooms, seats, reconnecting and the turn timer
server/bot.js               Computer players
server/gameLogic.js         Game rules
server/*.test.js            Rule and multiplayer tests
client/src/App.js           Connects to the server and picks the screen
server/families.js          Creature names and pictures
server/pokemonData.js       Card costs, points and types
client/src/theme.js         Game name, tokens and colours
client/src/components/      Screens, cards, tokens, scenes and animations
```

## Tests

```bash
npm test                    # rules, multiplayer and computer players
cd client && npm test       # app opens correctly
```
