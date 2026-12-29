# Wildbond

A web multiplayer creature-collecting strategy game for 2 to 4 players. Take tokens, catch creatures, evolve them, and reach 18 points.

## Start

You need Node.js 18 or newer. The first time, run `npm run install-all`.

- **Play with friends:** `npm run play`, then open `http://localhost:3001`. One address serves everything.
- **Work on the code:** `npm run dev`, then open `http://localhost:3000`. The page updates as you edit.

## How to play

Each turn:

1. **Do one thing:** take 3 different tokens, take 2 the same (if 4 or more are left), reserve a card and gain a Master Ball, or catch a creature.
2. **Return tokens** if you hold more than 10.
3. **Evolve one creature** (optional) if your bonuses meet its cost and the next stage is face up or in your reserve. Tokens can't pay for this.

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

The pictures are not in the repository. On another computer, copy `client/public/pokemon-images/` and `client/public/token-images/` there yourself.

Edit `server/families.js`. To replace a whole evolution family, change `name` and `image` for its three members and put the pictures in `client/public/pokemon-images/`. Costs stay the same. Restart the server afterwards.

Token names, colours and the game name are in `client/src/theme.js`.

## Playing together

1. Create a room and send friends the link or the four-letter code. The link works for anyone on the same network, if your firewall allows the port (3001 for `play`; 3000 and 3001 for `dev`).
2. Fill empty seats with computer players, and choose a turn timer: off, 30, 60 or 90 seconds.
3. If someone refreshes or loses connection, they get their seat back in the same tab. Until then a computer plays their turns. If everyone leaves, the game pauses for about 10 minutes.
4. When time runs out, the player takes tokens automatically and the turn moves on.

Games are kept in memory, so restarting the server ends them. 
## Project structure

```
server/index.js             Starts the server
server/rooms.js             Rooms, seats, reconnecting and the turn timer
server/bot.js               Computer players
server/gameLogic.js         Game rules
server/*.test.js            Rule and multiplayer tests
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
