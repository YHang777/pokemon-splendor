<div align="center">

# Board Games

**Play online with friends, or against the computer.**

## [▶ Play now](https://boardgames-ryjj.onrender.com/)

2 to 6 players · phone or computer · nothing to install

| [Pokemon Splendor](#pokemon-splendor) | [Tidehaven](#tidehaven) |
|:---:|:---:|
| <img src="docs/table.jpg" width="400" alt="Pokemon Splendor: cards, Poké Ball tokens and four players"> | <img src="docs/tidehaven.jpg" width="400" alt="Tidehaven: an island map with camps, towns and trails"> |
| Collect Poké Balls, catch Pokémon and evolve your team | Settle islands, trade goods and sail to new shores |

</div>

## Start a game

1. Open the [site](https://boardgames-ryjj.onrender.com/), pick a game and type your name.
2. Create a room, then send your friends the link or the 4-letter code.
3. Not enough friends? Add computer players.
4. Choose the **game rules**, then press **Start game**!

---

## Pokemon Splendor

<img src="client/public/token-images/poke.png" width="36" alt=""> <img src="client/public/token-images/great.png" width="36" alt=""> <img src="client/public/token-images/ultra.png" width="36" alt=""> <img src="client/public/token-images/heal.png" width="36" alt=""> <img src="client/public/token-images/quick.png" width="36" alt=""> <img src="client/public/token-images/master.png" width="36" alt="">

Collect Poké Balls, catch Pokémon and evolve your team. First to 18 points wins!

### On your turn

**Do one of these:**

- 🔴🔵🟡 **Take 3 different balls**
- 🔴🔴 **Take 2 of the same ball**, if that pile has 4 or more
- ⭐ **Catch a Pokémon** by paying the balls at the bottom of its card
- 🔖 **Reserve a card** for later and get a Master Ball, which counts as any colour

**Then evolve!** If your bonuses match the ▲ on a Pokémon you own, and its next stage is on the table or in your reserve, evolve it for free.

You can keep up to 10 balls and 3 reserved cards, unless the host changes the rules.

### How to win

- The number in the **white star** is the card's points. No star means 0 points.
- Every Pokémon you catch also gives a **bonus ball**, so later cards cost less.
- When someone reaches **18 points**, finish the round. The most points wins! In a tie, the most evolved Pokémon wins, then the most Pokémon.

### Make it your own

The host can change these before each game:

| Rule | Standard | Choices |
|---|:---:|---|
| Players | Up to 4 | Up to 4, 5, 6 |
| Points to win | 18 | 12, 18, 24, 30 |
| Most balls held | 10 | 8, 10, 12, 15 |
| Reserved cards | 3 | 1, 2, 3, 5 |
| Evolve per turn | Once | Once, no limit |
| Turn timer | 60s, or 30s with 5 or 6 seats | Off, 30s, 60s, 90s |

**5 or 6 players?** 31 more cards join the table, with the families of Pichu, Torchic, Froakie, Gible and Ralts, plus Kangaskhan, Mimikyu, Lugia and Ho-Oh. There are more Poké Balls too.

If the cards run out, or nobody catches, reserves or evolves for 10 rounds, the most points wins.

### On your phone

| Your turn | Catch a Pokémon | See a rival's cards |
|:---:|:---:|:---:|
| <img src="docs/phone-table.jpg" width="240" alt="The game on a phone"> | <img src="docs/phone-catch.jpg" width="240" alt="Tapping a card shows it larger, with a Catch button"> | <img src="docs/phone-cards.jpg" width="240" alt="Another player's caught Pokémon"> |

Tap any card to see it bigger. Tap any player to see what they've caught.

---

## Tidehaven

Gather goods, settle the islands and keep clear of the storm. First to 10 points wins!

### On your turn

1. **Roll the dice.** Every tile with that number gives a good to each camp beside it, and two to each town.
2. **Trade** with the other players, or with the bank: 4 of one good for 1 of another. Ports make that 3 or 2.
3. **Build** as much as you can pay for:

| Build | Cost | What it does |
|---|---|---|
| Trail | 1 timber, 1 reed | Reaches new places on land |
| Boat | 1 timber, 1 honey | Reaches new places by sea |
| Camp | 1 timber, 1 reed, 1 honey, 1 fruit | 1 point, and gathers goods |
| Town | 2 fruit, 3 crystal | Replaces a camp: 2 points, and twice the goods |
| Discovery card | 1 honey, 1 fruit, 1 crystal | A surprise to play from your next turn |

**Rolled a 7?** The storm comes! Anyone with more than 7 goods loses half. Move the storm to stop a tile giving goods, and take one from someone beside it.

### Extra points

- **Longest route**, with at least 5 trails and boats: 2 points
- **Most Storm Keepers** played, at least 3: 2 points
- **First camp on a new island**, where you didn't start: 2 points
- **Landmark** cards: 1 point each, kept secret until the end

### Maps

| Map | What it's like |
|---|---|
| First Shore | One island and no boats. The best place to learn |
| Twin Isles | Two islands across a channel |
| Scattered Cays | A big island with little ones all around it |
| The Lagoon | A ring of land around hidden springs |
| Crescent Bay | A curved coast, with rich isles across the bay |
| Uncharted | A new map, drawn at random for every game |

Land, numbers and ports change every game, and each map is bigger with 5 or 6 players. The host can also change the points to win (8, 10, 12 or 14), how many goods are safe from the storm (7, 9 or 12) and the turn timer.

---

## Talk to each other

Every room has a **chat** 💬 with quick reactions, and a **voice chat** 🎙️. Choose how your voice is sent:

- **Hold to talk:** hold the microphone button, or the V key on a computer.
- **Auto detect:** sends your voice only while you speak.
- **Always on:** everyone always hears you, unless you mute.

**For the clearest sound,** wear headphones and tick **I’m using headphones**. Press **Test voice** to hear yourself live, and **Pause** to stop.

Your browser asks to use your microphone the first time. Wind, fans and other noise are removed on your own device by [RNNoise](https://github.com/xiph/rnnoise). Voices go through the game server, so voice works wherever the game does. Nothing is recorded.

Music and sound effects have their own volume under the 🔊 button.

## Run it yourself

You need [Node.js](https://nodejs.org/) 18 or newer.

```
npm run install-all
npm run play
```

Then open http://localhost:3001. Run the tests with `npm test`.

| Where | What |
|---|---|
| `server/rooms.js` | Rooms, seats, chat, voice and timers, for every game |
| `server/gameLogic.js` | Pokemon Splendor's rules |
| `server/tidehaven/` | Tidehaven's rules, maps and computer players |
| `client/src/components/` | Pokemon Splendor's screens, and shared parts |
| `client/src/tidehaven/` | Tidehaven's screens |

To add a Tidehaven map, draw it in `server/tidehaven/maps.js`, then add its name in `client/src/tidehaven/theme.js`.

<details>
<summary>Put it online with Render</summary>

Create a **Web Service**, not a Static Site.

| Setting | Value |
|---|---|
| Branch | `main` |
| Build Command | `npm run install-all && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/health` |
| Environment variable | `ONLINE` = `true` |

Use one instance, because games are kept in memory. A new deploy ends any games in progress.

</details>

---

<sub>Pokemon Splendor is a fan-made game, not affiliated with Nintendo or The Pokémon Company. Tidehaven is an original game.</sub>
